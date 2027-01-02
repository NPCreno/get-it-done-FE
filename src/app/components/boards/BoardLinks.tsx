"use client";
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type PointerEvent as ReactPointerEvent } from "react";
import { useSearchParams } from "next/navigation";
import { Link2, Plus } from "lucide-react";
import { Button } from "@/app/components/ui/button";
import type { LinkedTask } from "@/app/contracts/linkRows";
import type { ITask } from "@/app/interface/ITask";
import { setShowLinks, useShowLinks } from "@/lib/boardLinks";
import { LINK_COPY, chainOf, dropVerdict, edgesOf, titleOfLinked, type LinkEdge } from "@/lib/links";
import { openLinkPicker, runLinksJob } from "@/lib/linksPanel";
import { cn } from "@/lib/utils";

type Tasks = ReadonlyMap<string, Pick<ITask, "task_id" | "title" | "status" | "due_date" | "project_id" | "links">>;
interface Box {
  left: number;
  top: number;
  right: number;
  bottom: number;
}
const TYPING = "input, textarea, select, [contenteditable=true]";
const OVERLAY = '[role="dialog"][data-state="open"], [role="alertdialog"][data-state="open"], [role="menu"]';
/** As many links on one side of a card are drawn as one line with their number. */
const BUNDLE = 6;
const PLUS = 28;

/** "Show links" above the boards, and Shift+L. */
export function ShowLinksButton({ tasks }: { tasks: Tasks }) {
  const count = useMemo(() => edgesOf(tasks.values()).length, [tasks]);
  const on = useShowLinks(count);
  useEffect(() => {
    if (!count) return;
    const onKey = (e: KeyboardEvent) => {
      const at = e.target as HTMLElement | null;
      if (e.key.toLowerCase() !== "l" || !e.shiftKey || e.ctrlKey || e.metaKey || e.altKey || e.repeat || at?.closest?.(TYPING) || document.querySelector(OVERLAY)) return;
      e.preventDefault();
      setShowLinks(!on);
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [on, count]);
  if (!count) return null;
  return (
    <Button variant="secondary" size="sm" title="Shift+L" onClick={() => setShowLinks(!on)}>
      <Link2 aria-hidden="true" strokeWidth={2} />
      {on ? LINK_COPY.hide : LINK_COPY.show}
    </Button>
  );
}

const midY = (b: Box) => (b.top + b.bottom) / 2;

/** From the right of the first card to the left of the next; in one column around its right side. */
function curve(a: Box, b: Box): { d: string; mid: [number, number] } {
  const fromRight = b.left >= a.right - 8;
  const fromLeft = b.right <= a.left + 8;
  const [x1, x2] = fromRight ? [a.right, b.left - 2] : fromLeft ? [a.left, b.right + 2] : [a.right, b.right + 2];
  const [y1, y2] = [midY(a), midY(b)];
  const pull = fromRight || fromLeft ? Math.max(24, Math.abs(x2 - x1) / 2) : 20 + Math.min(16, Math.abs(y2 - y1) / 16); // longer ones go wider, so they don't lie on each other
  const c1 = x1 + (fromLeft ? -pull : pull);
  const c2 = x2 + (fromRight ? -pull : pull);
  return { d: `M${x1},${y1} C${c1},${y1} ${c2},${y2} ${x2},${y2}`, mid: [(x1 + 3 * c1 + 3 * c2 + x2) / 8, (y1 + y2) / 2] };
}

interface Draw {
  from: string;
  x: number;
  y: number;
  to: string | null;
  verdict: ReturnType<typeof dropVerdict>;
}
const DROP_TEXT = { ok: "Drop: comes after this", loop: "Would make a circle", have: "Already linked" } as const;

/**
 * FEAT-32, over the boards: a line from every task to the one that comes after it, with all of them shown or only
 * those of the card under the pointer or with the focus; and the + on that card, dragged onto another to link them.
 * A screen reader has the same in the cards' names.
 */
export default function BoardLinks({ tasks, canLink, hidden }: { tasks: Tasks; canLink: boolean; hidden: boolean }) {
  const root = useRef<HTMLDivElement>(null);
  const [boxes, setBoxes] = useState<ReadonlyMap<string, Box>>(new Map());
  const [size, setSize] = useState({ w: 0, h: 0 });
  const [hover, setHover] = useState<string | null>(null);
  const [focus, setFocus] = useState<string | null>(null);
  const [draw, setDraw] = useState<Draw | null>(null);
  const edges = useMemo(() => edgesOf(tasks.values()), [tasks]);
  const showAll = useShowLinks(edges.length);
  const at = draw?.from ?? hover ?? focus;
  const chain = useMemo(() => (at && edges.some((e) => e.from === at || e.to === at) ? chainOf(edges, at) : null), [at, edges]);

  // Where the cards are, in the scroller's own coordinates.
  const measure = useCallback(() => {
    const scroller = root.current?.parentElement;
    if (!scroller) return;
    const o = scroller.getBoundingClientRect();
    const [dx, dy] = [scroller.scrollLeft - o.left - scroller.clientLeft, scroller.scrollTop - o.top - scroller.clientTop];
    const next = new Map<string, Box>();
    let [w, h] = [0, 0];
    for (const el of scroller.querySelectorAll<HTMLElement>("[data-task-id]")) {
      const r = el.getBoundingClientRect();
      const b = { left: r.left + dx, top: r.top + dy, right: r.right + dx, bottom: r.bottom + dy };
      next.set(el.dataset.taskId!, b);
      w = Math.max(w, b.right + 14);
      h = Math.max(h, b.bottom);
    }
    setBoxes((was) => (was.size === next.size && [...next].every(([id, b]) => same(was.get(id), b)) ? was : next));
    setSize((was) => (was.w === w && was.h === h ? was : { w, h }));
  }, []);
  useLayoutEffect(measure);
  useEffect(() => {
    const scroller = root.current?.parentElement;
    if (!scroller) return;
    let frame = 0;
    const soon = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(measure);
    };
    const ro = new ResizeObserver(soon);
    ro.observe(scroller);
    for (const c of scroller.children) ro.observe(c);
    const mo = new MutationObserver((list) => {
      if (list.every((m) => root.current?.contains(m.target))) return;
      for (const c of scroller.children) ro.observe(c);
      soon();
    });
    mo.observe(scroller, { childList: true, subtree: true });
    // Cards slide to their places.
    scroller.addEventListener("transitionend", soon);
    return () => {
      cancelAnimationFrame(frame);
      ro.disconnect();
      mo.disconnect();
      scroller.removeEventListener("transitionend", soon);
    };
  }, [measure]);

  // The card under the pointer, and the one with the focus.
  useEffect(() => {
    const scroller = root.current?.parentElement;
    if (!scroller) return;
    const idAt = (e: Event) => (e.target as HTMLElement).closest<HTMLElement>("[data-task-id]")?.dataset.taskId ?? null;
    const over = (e: Event) => {
      if (!(e.target as HTMLElement).closest("[data-link-plus]")) setHover(idAt(e));
    };
    const leave = () => setHover(null);
    const focused = (e: Event) => setFocus((e.target as HTMLElement).matches(":focus-visible") ? idAt(e) : null);
    const blurred = () => setFocus(null);
    scroller.addEventListener("pointerover", over);
    scroller.addEventListener("pointerleave", leave);
    scroller.addEventListener("focusin", focused);
    scroller.addEventListener("focusout", blurred);
    return () => {
      scroller.removeEventListener("pointerover", over);
      scroller.removeEventListener("pointerleave", leave);
      scroller.removeEventListener("focusin", focused);
      scroller.removeEventListener("focusout", blurred);
    };
  }, []);

  // The cards themselves say whether they are in the chain, or the target.
  useLayoutEffect(() => {
    const scroller = root.current?.parentElement;
    if (!scroller) return;
    for (const el of scroller.querySelectorAll<HTMLElement>("[data-task-id]")) {
      const id = el.dataset.taskId!;
      if (chain && !hidden && !draw) el.dataset.chain = chain.has(id) ? "in" : "out";
      else delete el.dataset.chain;
      if (draw?.to === id && draw.verdict) el.dataset.linkTarget = draw.verdict;
      else delete el.dataset.linkTarget;
    }
  });

  // "See on the board": `?focus=` brings its card here and gives it the focus.
  const wanted = useSearchParams()?.get("focus") ?? null;
  const went = useRef<string | null>(null);
  useEffect(() => {
    if (!wanted || went.current === wanted || !boxes.has(wanted)) return;
    went.current = wanted;
    const el = root.current?.parentElement?.querySelector<HTMLElement>(`[data-task-id="${CSS.escape(wanted)}"]`);
    el?.scrollIntoView({ block: "center", inline: "center" });
    el?.focus({ preventScroll: true });
    setFocus(wanted);
  }, [wanted, boxes]);

  // Drawing a line from the +.
  const place = (x: number, y: number) => {
    const scroller = root.current!.parentElement!;
    const o = scroller.getBoundingClientRect();
    return { x: x - o.left - scroller.clientLeft + scroller.scrollLeft, y: y - o.top - scroller.clientTop + scroller.scrollTop };
  };
  const moved = useRef(false);
  const start = (e: ReactPointerEvent<HTMLButtonElement>, from: string) => {
    if (e.button !== 0) return;
    e.preventDefault();
    const [x0, y0] = [e.clientX, e.clientY];
    const scroller = root.current!.parentElement!;
    moved.current = false;
    let last = { x: x0, y: y0 };
    let now: Draw | null = null;
    let timer = 0;
    const look = () => {
      const card = document.elementsFromPoint(last.x, last.y).find((el) => el.closest("[data-task-id]") && scroller.contains(el))?.closest<HTMLElement>("[data-task-id]");
      const to = card?.dataset.taskId ?? null;
      now = { from, ...place(last.x, last.y), to, verdict: to && tasks.get(to)?.status !== "Complete" ? dropVerdict(edges, from, to) : null };
      setDraw(now);
    };
    const move = (ev: PointerEvent) => {
      last = { x: ev.clientX, y: ev.clientY };
      if (!moved.current && Math.hypot(last.x - x0, last.y - y0) < 5) return;
      if (!moved.current) {
        moved.current = true;
        // Near an edge the boards and the page follow.
        timer = window.setInterval(() => {
          const o = scroller.getBoundingClientRect();
          const dx = last.x > o.right - 40 ? 12 : last.x < o.left + 40 ? -12 : 0;
          const dy = last.y > window.innerHeight - 40 ? 12 : last.y < 90 ? -12 : 0;
          if (!dx && !dy) return;
          scroller.scrollLeft += dx;
          window.scrollBy(0, dy);
          look();
        }, 16);
      }
      look();
    };
    const end = () => {
      clearInterval(timer);
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
      window.removeEventListener("pointercancel", end);
      window.removeEventListener("keydown", key, true);
      setDraw(null);
      stop.current = null;
    };
    const up = () => {
      const d = now;
      end();
      if (d?.to && d.verdict === "ok")
        runLinksJob({ kind: "add", links: [{ before: from, after: d.to }], said: `${tasks.get(d.to)?.title ?? "It"} now comes after ${tasks.get(from)?.title ?? "it"}` });
    };
    const key = (ev: KeyboardEvent) => {
      if (ev.key !== "Escape") return;
      ev.preventDefault();
      ev.stopPropagation();
      end();
    };
    stop.current = end;
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
    window.addEventListener("pointercancel", end);
    window.addEventListener("keydown", key, true);
  };
  const stop = useRef<(() => void) | null>(null);
  useEffect(() => () => stop.current?.(), []);

  const inChain = (e: LinkEdge) => !!chain && chain.has(e.from) && chain.has(e.to);
  const drawn = hidden ? [] : edges.filter((e) => boxes.has(e.from) && boxes.has(e.to) && (showAll || inChain(e)));
  const many = (side: "from" | "to") => {
    const n = new Map<string, number>();
    for (const e of drawn) n.set(e[side], (n.get(e[side]) ?? 0) + 1);
    return new Map([...n].filter(([id, k]) => k >= BUNDLE && !(at === id && chain)));
  };
  const [outs, ins] = [many("from"), many("to")];
  const lines = drawn.filter((e) => !outs.has(e.from) && !ins.has(e.to));
  const bundles = [...[...outs].map(([id, n]) => ({ id, n, right: true })), ...[...ins].map(([id, n]) => ({ id, n, right: false }))];

  // Linked tasks that aren't on the screen: a word on the card's edge.
  const stubs = hidden
    ? []
    : [...boxes].flatMap(([id, box]) => {
        const t = tasks.get(id);
        if (!t?.links || t.status === "Complete" || !(showAll || chain?.has(id))) return [];
        const away = (l: LinkedTask) => !!l.task_id && !l.done && !l.trashed && !boxes.has(l.task_id);
        const next = t.links.before.filter(away);
        const prior = t.links.after.filter(away);
        const [first, n] = next.length ? [next[0], next.length] : [prior[0], prior.length];
        if (!first) return [];
        const where = first.project_id !== t.project_id && first.project_title ? `${first.project_title}: ` : "";
        return [{ id, box, text: `${next.length ? "→" : "←"} ${where}${titleOfLinked(first)}${n > 1 ? ` +${n - 1}` : ""}` }];
      });

  const plusFor = canLink && !hidden && at && tasks.get(at)?.status !== "Complete" ? at : null;
  const plusBox = plusFor ? boxes.get(plusFor) : undefined;
  const target = draw?.to ? boxes.get(draw.to) : undefined;
  return (
    <div ref={root} className="pointer-events-none absolute left-0 top-0 z-[3] font-body">
      <svg aria-hidden="true" data-board-lines="" width={size.w} height={size.h} className="absolute left-0 top-0 overflow-visible text-primary">
        <defs>
          <marker id="link-arrow" viewBox="0 0 8 8" refX="7" refY="4" markerWidth="5" markerHeight="5" orient="auto">
            <path d="M0,0 L8,4 L0,8 z" fill="currentColor" />
          </marker>
        </defs>
        {lines.map((e) => (
          <path
            key={e.id}
            data-line={e.over ? "over" : "waiting"}
            d={curve(boxes.get(e.from)!, boxes.get(e.to)!).d}
            fill="none"
            stroke="currentColor"
            strokeWidth={2}
            strokeDasharray={e.over ? "5 5" : undefined}
            markerEnd="url(#link-arrow)"
            className={cn("transition-opacity", chain && !inChain(e) && "opacity-20")}
          />
        ))}
        {/* After the lines, so none crosses them. */}
        {lines
          .filter((e) => e.early)
          .map((e) => (
            <g key={e.id} data-early="" transform={`translate(${curve(boxes.get(e.from)!, boxes.get(e.to)!).mid})`} className={cn("transition-opacity", chain && !inChain(e) && "opacity-20")}>
              <circle r={9} className="fill-surface-raised" stroke="currentColor" strokeWidth={2} />
              <text textAnchor="middle" dominantBaseline="central" fontSize={12} fontWeight={700} fill="currentColor">
                !
              </text>
            </g>
          ))}
        {bundles.map(({ id, n, right }) => {
          const b = boxes.get(id)!;
          const x = right ? b.right : b.left;
          const y = midY(b);
          return (
            <g key={`${id}${right}`} data-bundle={n}>
              <path d={`M${x},${y} h${right ? 14 : -14}`} stroke="currentColor" strokeWidth={6} strokeLinecap="round" />
              <circle cx={x + (right ? 14 : -14)} cy={y} r={11} className="fill-surface-raised" stroke="currentColor" strokeWidth={2} />
              <text x={x + (right ? 14 : -14)} y={y} textAnchor="middle" dominantBaseline="central" fontSize={12} fontWeight={700} fill="currentColor">
                {n}
              </text>
            </g>
          );
        })}
        {draw && boxes.has(draw.from) ? (
          <path
            data-drawing=""
            d={`M${boxes.get(draw.from)!.right},${midY(boxes.get(draw.from)!)} L${draw.x},${draw.y}`}
            fill="none"
            stroke="currentColor"
            strokeWidth={2}
            strokeDasharray="2 5"
            strokeLinecap="round"
          />
        ) : null}
      </svg>
      {stubs.map((s) => (
        <span
          key={s.id}
          aria-hidden="true"
          data-link-stub=""
          style={{ left: s.box.left + 40, top: s.box.bottom - 9, maxWidth: s.box.right - s.box.left - 60 }}
          className="absolute truncate rounded-full border border-border-strong bg-surface-raised px-2 text-[11px] leading-4 text-secondary"
        >
          {s.text}
        </span>
      ))}
      {draw && target && draw.verdict ? (
        <span
          data-link-drop=""
          style={{ left: target.left + 12, top: target.top - 12 }}
          className={cn("absolute whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-bold leading-5", draw.verdict === "ok" ? "bg-accent text-on-accent" : "border border-border-strong bg-surface-raised text-primary")}
        >
          {DROP_TEXT[draw.verdict]}
        </span>
      ) : null}
      {plusFor && plusBox && tasks.has(plusFor) ? (
        <button
          type="button"
          tabIndex={-1}
          data-link-plus=""
          aria-label={`Link ${tasks.get(plusFor)!.title} to another task`}
          title="Drag onto the task that comes after"
          style={{ left: plusBox.right - PLUS / 2, top: Math.min(plusBox.bottom - PLUS / 2, Math.max(midY(plusBox), plusBox.top + 60)) - PLUS / 2, width: PLUS, height: PLUS }}
          onPointerDown={(e) => start(e, plusFor)}
          onClick={() => {
            if (!moved.current) openLinkPicker([tasks.get(plusFor)!], "before");
          }}
          className="pointer-events-auto absolute grid cursor-crosshair touch-none place-items-center rounded-full border-2 bg-surface-raised text-primary shadow-raised [border-color:var(--text-primary)]"
        >
          <Plus aria-hidden="true" strokeWidth={2.5} className="size-4" />
        </button>
      ) : null}
    </div>
  );
}

const same = (a: Box | undefined, b: Box) => !!a && Math.abs(a.left - b.left) < 0.5 && Math.abs(a.top - b.top) < 0.5 && Math.abs(a.right - b.right) < 0.5 && Math.abs(a.bottom - b.bottom) < 0.5;
