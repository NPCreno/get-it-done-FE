"use client";
import { useCallback, useEffect, useRef, useState, type PointerEvent as ReactPointerEvent, type RefObject } from "react";
import { pulled, spanOf, type Day, type Grip, type Span } from "@/lib/timeline";
import type { ITask } from "@/app/interface/ITask";

const LONG_PRESS_MS = 400;
const EDGE = 44;
const EDGE_STEP = 10;

export interface Drag {
  id: string;
  task: ITask;
  /** Null: lifted from the tray. */
  was: Span | null;
  grip: Grip;
  /** Where it would land; null over nothing, or over the tray. */
  now: Span | null;
  overTray: boolean;
  x: number;
  y: number;
}

interface Options {
  scroller: RefObject<HTMLDivElement | null>;
  tray: RefObject<HTMLDivElement | null>;
  /** The first day drawn and the width of one, as they are now. */
  first: Day;
  column: number;
  locked: boolean;
  onLocked: (id: string) => void;
  onLift: (task: ITask) => void;
  onDrop: (task: ITask, next: Span | null) => void;
}

/**
 * FEAT-33: dragging a bar, one of its ends, or a task out of the tray. It snaps to whole days and scrolls at the edges;
 * Esc puts it back. With a finger it lifts after a long press, so a swipe still scrolls.
 */
export function useBarDrag(opts: Options) {
  const [drag, setDrag] = useState<Drag | null>(null);
  const live = useRef(opts);
  useEffect(() => {
    live.current = opts;
  });
  const lifted = useRef(false);
  const stop = useRef<(() => void) | null>(null);
  /** The click that ends a drag opens nothing. */
  const justDragged = useRef(false);
  useEffect(() => () => stop.current?.(), []);

  // A lifted bar moves with the finger; the page under it doesn't.
  useEffect(() => {
    const hold = (e: TouchEvent) => {
      if (lifted.current && e.cancelable) e.preventDefault();
    };
    document.addEventListener("touchmove", hold, { passive: false });
    return () => document.removeEventListener("touchmove", hold);
  }, []);

  const press = useCallback((e: ReactPointerEvent, task: ITask) => {
    if (e.button !== 0 || !e.isPrimary) return;
    stop.current?.();
    const touch = e.pointerType === "touch";
    const was = spanOf(task);
    const grip: Grip = touch || !was ? "move" : (((e.target as Element).closest<HTMLElement>("[data-grip]")?.dataset.grip as Grip | undefined) ?? "move");
    const [x0, y0] = [e.clientX, e.clientY];
    const scroll0 = live.current.scroller.current?.scrollLeft ?? 0;
    let [x, y] = [x0, y0];
    let frame = 0;
    let state: Drag | null = null;

    const update = () => {
      const { scroller, tray, first, column } = live.current;
      const el = scroller.current;
      if (!el) return;
      const box = el.getBoundingClientRect();
      const t = tray.current?.getBoundingClientRect();
      const overTray = !!t && grip === "move" && !task.repeat && y >= t.top && y <= t.bottom && x >= t.left && x <= t.right;
      let now: Span | null = null;
      if (was) now = overTray ? null : pulled(was, grip, Math.round((x - x0 + el.scrollLeft - scroll0) / column));
      else if (x >= box.left && x <= box.right && y >= box.top && y <= box.bottom) {
        const day = first + Math.floor((x - box.left + el.scrollLeft) / column);
        now = { from: day, to: day };
      }
      state = { id: task.task_id, task, was, grip, now, overTray, x, y };
      setDrag(state);
    };
    const atEdge = () => {
      const el = live.current.scroller.current;
      const box = el?.getBoundingClientRect();
      if (el && box && y >= box.top && y <= box.bottom) {
        const by = x < box.left + EDGE ? -EDGE_STEP : x > box.right - EDGE ? EDGE_STEP : 0;
        if (by) {
          const before = el.scrollLeft;
          el.scrollLeft += by;
          if (el.scrollLeft !== before) update();
        }
      }
      frame = requestAnimationFrame(atEdge);
    };
    const end = () => {
      clearTimeout(timer);
      cancelAnimationFrame(frame);
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
      window.removeEventListener("pointercancel", end);
      window.removeEventListener("keydown", onKey, true);
      window.removeEventListener("contextmenu", onMenu, true);
      if (lifted.current) {
        justDragged.current = true;
        setTimeout(() => (justDragged.current = false), 50);
      }
      lifted.current = false;
      stop.current = null;
      setDrag(null);
    };
    const lift = () => {
      if (live.current.locked) {
        live.current.onLocked(task.task_id);
        lifted.current = true; // so the click after it opens nothing
        end();
        return;
      }
      lifted.current = true;
      if (touch) navigator.vibrate?.(10);
      live.current.onLift(task);
      update();
      frame = requestAnimationFrame(atEdge);
    };
    const onMove = (m: PointerEvent) => {
      if (m.pointerId !== e.pointerId) return;
      [x, y] = [m.clientX, m.clientY];
      const far = Math.hypot(x - x0, y - y0);
      if (lifted.current) update();
      else if (touch && far > 8) end();
      else if (!touch && far > 4) lift();
    };
    const onUp = (u: PointerEvent) => {
      if (u.pointerId !== e.pointerId) return;
      const done = lifted.current ? state : null;
      end();
      if (!done) return;
      if (done.now) live.current.onDrop(task, done.now);
      else if (done.was && done.overTray) live.current.onDrop(task, null);
    };
    const onKey = (k: KeyboardEvent) => {
      if (k.key !== "Escape" || !lifted.current) return;
      k.preventDefault();
      k.stopPropagation();
      end();
    };
    // A long press is a lift here, not the browser's menu.
    const onMenu = (m: Event) => {
      if (touch) m.preventDefault();
    };
    const timer = touch ? setTimeout(lift, LONG_PRESS_MS) : undefined;
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
    window.addEventListener("pointercancel", end);
    window.addEventListener("keydown", onKey, true);
    window.addEventListener("contextmenu", onMenu, true);
    stop.current = end;
  }, []);

  return { drag, press, justDragged };
}
