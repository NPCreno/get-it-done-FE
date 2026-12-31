"use client";
import { createContext, useContext, useMemo, useState, type CSSProperties, type KeyboardEvent, type ReactNode, type TouchEvent } from "react";
import {
  DndContext,
  MouseSensor,
  TouchSensor,
  closestCenter,
  useSensor,
  useSensors,
  type Announcements,
  type Modifier,
  type UniqueIdentifier,
} from "@dnd-kit/core";
import { SortableContext, useSortable, verticalListSortingStrategy, type SortingStrategy } from "@dnd-kit/sortable";
import { SORT_MOTION, dropPlace, movedText, pickedUpText } from "@/lib/taskSort";
import { cn } from "@/lib/utils";
import type { ListSortApi } from "./useListSort";

interface DragState {
  api: ListSortApi;
  activeId: string | null;
  overId: string | null;
  drop: ReturnType<typeof dropPlace>;
}
const SortContext = createContext<DragState | null>(null);

const upDownOnly: Modifier = ({ transform }) => ({ ...transform, x: 0 });

/**
 * FEAT-23 drag on the go: the rows inside (`useSortRow`) can be dragged by their grip, or after a 350 ms press on a
 * touch screen, in any sort. A row stays in its own group: over another one nothing makes room, and it snaps back.
 */
export function SortDnd({ api, off = false, children }: { api: ListSortApi; /** FEAT-28: no dragging or moving while tasks are being selected. */ off?: boolean; children: ReactNode }) {
  const [activeId, setActive] = useState<string | null>(null);
  const [overId, setOver] = useState<string | null>(null);
  const sensors = useSensors(
    useSensor(MouseSensor, { activationConstraint: { distance: 4 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: SORT_MOTION.longPressMs, tolerance: 8 } })
  );
  const { places, rows, place, edgeText } = api;
  const ids = useMemo(() => rows.map((r) => r.task_id), [rows]);
  const titles = useMemo(() => new Map(rows.map((r) => [r.task_id, r.title])), [rows]);

  const strategy: SortingStrategy = (args) => {
    const from = places.get(ids[args.activeIndex]);
    const over = places.get(ids[args.overIndex]);
    return from && over && from.group === over.group ? verticalListSortingStrategy(args) : null;
  };

  const landing = (active: UniqueIdentifier, over: UniqueIdentifier | undefined) =>
    dropPlace(places, String(active), over === undefined ? null : String(over));
  const announcements: Announcements = {
    onDragStart: ({ active }) => {
      const at = places.get(String(active.id));
      return at ? pickedUpText(titles.get(String(active.id)) ?? "", at.index + 1, at.of) : undefined;
    },
    onDragOver: ({ active, over }) => {
      const to = landing(active.id, over?.id);
      return to === "edge" ? edgeText : to === null ? undefined : `Position ${to + 1}`;
    },
    onDragEnd: ({ active, over }) => {
      const to = landing(active.id, over?.id);
      return typeof to === "number" ? movedText(to + 1) : "Put back";
    },
    onDragCancel: () => "Put back",
  };
  const end = () => {
    setActive(null);
    setOver(null);
  };

  const state = useMemo<DragState>(
    () => ({ api, activeId, overId, drop: activeId ? dropPlace(places, activeId, overId) : null }),
    [api, activeId, overId, places]
  );
  return (
    <SortContext.Provider value={off ? null : state}>
      <DndContext
        sensors={sensors}
        collisionDetection={closestCenter}
        modifiers={[upDownOnly]}
        accessibility={{ announcements }}
        onDragStart={({ active, activatorEvent }) => {
          setActive(String(active.id));
          if (activatorEvent.type === "touchstart") navigator.vibrate?.(10);
        }}
        onDragOver={({ over }) => setOver(over ? String(over.id) : null)}
        onDragCancel={end}
        onDragEnd={({ active, over }) => {
          end();
          const to = landing(active.id, over?.id);
          if (typeof to === "number") place(String(active.id), to, "drag");
        }}
      >
        <SortableContext items={ids} strategy={strategy}>
          {children}
        </SortableContext>
      </DndContext>
    </SortContext.Provider>
  );
}

const reducedMotion = () => typeof window !== "undefined" && !!window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

const LINE = "absolute inset-x-0 z-10 h-0.5 rounded-full bg-accent pointer-events-none";
const LIFTED = "z-20 rounded-field bg-surface-raised shadow-[0_12px_28px_rgba(0,0,0,.24)]";
const EDGE_HINT =
  "pointer-events-none absolute left-12 top-full z-10 mt-1 whitespace-nowrap rounded-control bg-surface-raised px-2.5 py-1 text-[13px] font-semibold leading-5 text-primary shadow-raised border border-border";

export interface SortRowParts {
  /** Spread on the row's `<li>`. */
  props: {
    ref?: (el: HTMLElement | null) => void;
    style?: CSSProperties;
    className?: string;
    onTouchStart?: (e: TouchEvent<HTMLElement>) => void;
    onKeyDown?: (e: KeyboardEvent<HTMLElement>) => void;
  };
  /** Drawn first inside the row: the grip, the drop line, the edge hint. */
  parts: ReactNode;
  /** The row menu's moves; null outside a sortable list. */
  move: { up: (() => void) | null; down: (() => void) | null } | null;
}

/** A row of a sortable list. Outside one (or before the order is known) it adds nothing. */
export function useSortRow(taskId: string, gripClassName?: string): SortRowParts {
  const ctx = useContext(SortContext);
  const api = ctx?.api;
  const at = api?.places.get(taskId);
  const on = !!api?.ready && !!at;
  const movable = on && at.of > 1;
  const s = useSortable({
    id: taskId,
    disabled: !movable,
    transition: { duration: SORT_MOTION.slideMs, easing: "ease-out" },
    // The new order is drawn at the drop, in place already.
    animateLayoutChanges: () => false,
  });
  if (!api || !on) return { props: {}, parts: null, move: null };

  const lifted = s.isDragging;
  const still = reducedMotion();
  const t = s.transform;
  const line = ctx.activeId !== null && ctx.overId === taskId && typeof ctx.drop === "number";
  const from = ctx.activeId ? api.places.get(ctx.activeId)?.index ?? 0 : 0;
  const down = at.index > from;
  const listeners = s.listeners as Record<string, (e: unknown) => void> | undefined;
  const tilt = lifted && !still ? " rotate(-1deg) scale(1.01)" : "";
  return {
    props: {
      ref: s.setNodeRef,
      style: {
        transform: t ? `translate3d(0, ${Math.round(t.y)}px, 0)${tilt}` : undefined,
        transition: still ? undefined : s.transition,
      },
      className: cn("group/sort relative", movable && "[@media(pointer:coarse)]:select-none [-webkit-touch-callout:none]", lifted && LIFTED),
      onTouchStart: (e) => {
        if ((e.target as HTMLElement).closest("input, textarea, select")) return;
        listeners?.onTouchStart?.(e);
      },
      onKeyDown: (e) => api.onRowKeyDown(e, taskId),
    },
    parts: (
      <>
        {movable ? (
          <span
            aria-hidden="true"
            title="Drag to reorder"
            data-grip={taskId}
            onMouseDown={(e) => listeners?.onMouseDown?.(e)}
            onClick={(e) => e.stopPropagation()}
            className={cn(
              "absolute inset-y-0 left-0 z-10 flex w-4 cursor-grab items-center justify-center text-secondary opacity-0 transition-opacity [@media(pointer:coarse)]:hidden",
              "group-hover/sort:opacity-100 group-focus-within/sort:opacity-100",
              lifted && "cursor-grabbing opacity-100",
              gripClassName
            )}
          >
            <GripDots />
          </span>
        ) : null}
        {line && !lifted ? <span aria-hidden="true" className={cn(LINE, down ? "-bottom-px" : "-top-px")} /> : null}
        {lifted && ctx.drop === "edge" ? (
          <span aria-hidden="true" className={EDGE_HINT}>
            {api.edgeText}
          </span>
        ) : null}
      </>
    ),
    move: {
      up: at.index > 0 ? () => void api.place(taskId, at.index - 1, "button") : null,
      down: at.index < at.of - 1 ? () => void api.place(taskId, at.index + 1, "button") : null,
    },
  };
}

/** Moves a task to the top of its group (the row menu). */
export function useMoveToTop(taskId: string): (() => void) | null {
  const api = useContext(SortContext)?.api;
  const at = api?.places.get(taskId);
  return api?.ready && at && at.index > 0 ? () => void api.place(taskId, 0, "button") : null;
}

/** The six dots of a grip. */
export function GripDots() {
  return (
    <svg width="10" height="16" viewBox="0 0 12 18" fill="currentColor" aria-hidden="true">
      {[3, 9, 15].flatMap((y) => [3, 9].map((x) => <circle key={`${x}-${y}`} cx={x} cy={y} r="1.6" />))}
    </svg>
  );
}

/** "No due date · last", above a group's undated rows. */
export function UndatedLabel({ text, className }: { text: string; className?: string }) {
  return <li className={cn("px-4 pb-1 pt-2.5 text-[13px] leading-5 text-secondary", className)}>{text}</li>;
}
