"use client";
import type { KeyboardEvent, MouseEvent, PointerEvent } from "react";
import { ArrowLeft, ArrowRight, Circle, CircleCheck, Clock, Lock, Repeat } from "lucide-react";
import type { ITask } from "@/app/interface/ITask";
import { cn } from "@/lib/utils";

export const BAR_H = 32;
/** Around a title inside its bar: the shape, and room at both ends. */
export const INSIDE = 46;
const HATCH = "[background-image:repeating-linear-gradient(-45deg,transparent_0_5px,var(--border-strong)_5px_6px)]";
const GRIP =
  "absolute inset-y-0 w-3 cursor-ew-resize opacity-0 transition-opacity duration-fast group-hover/bar:opacity-100 group-focus-visible/bar:opacity-100 max-md:hidden [@media(pointer:coarse)]:hidden " +
  "after:absolute after:inset-y-2 after:left-1 after:w-1 after:rounded-full after:bg-[var(--text-primary)]";

export interface BarBox {
  left: number;
  width: number;
}

export interface TimelineRowProps {
  task: ITask;
  name: string;
  top: number;
  height: number;
  bar: BarBox;
  point: boolean;
  side: "in" | "after" | "before";
  /** All the days there are, in pixels. */
  full: number;
  late: string | null;
  locked: boolean;
  /** One day, always: no ends to pull. */
  noGrips: boolean;
  lifted: boolean;
  /** Where it was, while it moves. */
  ghost: BarBox | null;
  tip: string | null;
  /** Later days of a repeating task. */
  later: readonly BarBox[];
  /** Out of sight on that side. */
  off: "left" | "right" | null;
  tabStop: boolean;
  shaking: boolean;
  onPress: (e: PointerEvent) => void;
  onOpen: () => void;
  onMenu: (e: MouseEvent) => void;
  onKey: (e: KeyboardEvent) => void;
  onFocus: () => void;
  onFind: () => void;
}

export function TimelineRow(p: TimelineRowProps) {
  const { task, bar, side } = p;
  const done = task.status === "Complete";
  const Shape = done ? CircleCheck : Circle;
  const title = <span className={cn("whitespace-nowrap text-sm font-semibold leading-5", done && "font-normal text-secondary line-through")}>{task.title}</span>;
  const late = p.late ? (
    <span className="flex items-center gap-1 whitespace-nowrap text-[13px] leading-5 text-primary">
      <Clock aria-hidden="true" strokeWidth={2} className="size-3.5 shrink-0" />
      {p.late}
    </span>
  ) : null;
  const y = (p.height - BAR_H) / 2;
  const before = side === "before";
  return (
    <div role="presentation" data-row={task.task_id} className="absolute left-0 border-b border-border" style={{ top: p.top, height: p.height, width: p.full }}>
      {p.later.map((b) => (
        <span key={b.left} aria-hidden="true" className="absolute grid place-items-center rounded-control border-[1.5px] border-dashed bg-surface-raised opacity-50 [border-color:var(--text-primary)]" style={{ left: b.left, width: b.width, top: y, height: BAR_H }}>
          {b.width >= 20 ? <Repeat strokeWidth={2} className="size-3.5" /> : null}
        </span>
      ))}
      {p.ghost ? <span aria-hidden="true" className="absolute rounded-control border-[1.5px] border-dashed border-border-strong" style={{ left: p.ghost.left, width: p.ghost.width, top: y, height: BAR_H }} /> : null}
      <button
        type="button"
        data-bar={task.task_id}
        aria-label={p.name}
        aria-haspopup="dialog"
        tabIndex={p.tabStop ? 0 : -1}
        onPointerDown={p.onPress}
        onClick={p.onOpen}
        onContextMenu={p.onMenu}
        onKeyDown={p.onKey}
        onKeyUp={(e) => {
          // Space opens the task on the way down; the button's own click would do it again.
          if (e.key === " ") e.preventDefault();
        }}
        onFocus={p.onFocus}
        onDragStart={(e) => e.preventDefault()}
        className={cn(
          "group/bar absolute flex cursor-grab select-none items-center rounded-control border-[1.5px] text-left text-primary [-webkit-touch-callout:none] [border-color:var(--text-primary)]",
          "focus-visible:[outline-style:solid] focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-focus-ring",
          p.point ? "justify-center border-dashed bg-surface-raised" : "bg-accent-subtle",
          done && "bg-surface-sunken [border-color:var(--border-strong)]",
          late && HATCH,
          p.locked && "cursor-default border-dotted",
          p.lifted && "z-[3] cursor-grabbing shadow-raised",
          p.shaking && "shake motion-reduce:animate-none"
        )}
        style={{ left: bar.left, width: bar.width, top: y, height: BAR_H }}
      >
        {/* Stays in sight while its bar is half scrolled away. */}
        <span className={cn("flex items-center gap-1.5", !p.point && "sticky left-2 px-2", bar.width < 24 && "hidden")}>
          <Shape aria-hidden="true" strokeWidth={2} className={cn("size-4 shrink-0", done && "text-success", late && "rounded-full bg-accent-subtle", p.point && task.repeat && "hidden")} />
          {task.repeat ? <Repeat aria-hidden="true" strokeWidth={2} className="size-3.5 shrink-0" /> : null}
          {p.locked && !p.point ? <Lock aria-hidden="true" strokeWidth={2} className="size-3.5 shrink-0" /> : null}
          {side === "in" ? title : null}
        </span>
        {p.noGrips || p.locked ? null : (
          <>
            <span data-grip="start" title="Drag to set the first day" className={cn(GRIP, p.point ? "-left-2.5" : "left-0", p.lifted && "opacity-100")} />
            {p.point ? null : <span data-grip="due" title="Drag to set the due day" className={cn(GRIP, "right-0", p.lifted && "opacity-100")} />}
          </>
        )}
      </button>
      {!p.off && (side !== "in" || late) ? (
        <span
          aria-hidden="true"
          className={cn("pointer-events-none absolute flex items-center gap-2", before && "flex-row-reverse")}
          style={{ top: y, height: BAR_H, ...(before ? { right: p.full - bar.left + 8 } : { left: bar.left + bar.width + 8 }) }}
        >
          {side === "in" ? null : title}
          {late}
        </span>
      ) : null}
      {p.tip ? (
        <span aria-hidden="true" className="pointer-events-none absolute z-[4] -translate-x-1/2 whitespace-nowrap rounded-control bg-[var(--text-primary)] px-2 py-1 text-[13px] font-semibold leading-4 text-[var(--surface-raised)]" style={{ left: bar.left + bar.width / 2, top: y - 27 }}>
          {p.tip}
        </span>
      ) : null}
      {p.off ? (
        <div className={cn("relative z-[2] flex h-full items-center", p.off === "right" && "justify-end")}>
          <button
            type="button"
            tabIndex={-1}
            aria-hidden="true"
            onClick={p.onFind}
            className="sticky left-2 right-2 flex max-w-[240px] items-center gap-1.5 rounded-control bg-surface-raised px-1.5 py-1 text-[13px] leading-5 text-secondary hover:text-primary"
          >
            {p.off === "left" ? <ArrowLeft strokeWidth={2} className="size-3.5 shrink-0" /> : null}
            <span className={cn("truncate", done && "line-through")}>{task.title}</span>
            {p.off === "right" ? <ArrowRight strokeWidth={2} className="size-3.5 shrink-0" /> : null}
          </button>
        </div>
      ) : null}
    </div>
  );
}
