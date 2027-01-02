"use client";
import { useEffect, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { Check, CircleAlert, FileText, Lock, Maximize2, MessageSquare, Repeat, RotateCcw } from "lucide-react";
import { BoxMark } from "@/app/components/bulk/SelectParts";
import type { RowNote } from "@/app/components/bulk/useBulkSelect";
import { DoneCheck } from "@/app/components/ui/DoneCheck";
import { StarButton } from "@/app/components/stars/StarButton";
import { useTaskStar } from "@/app/components/stars/useTaskStar";
import { TagDot } from "@/app/components/tags/TaskTags";
import { useTaskDone } from "@/app/components/tasks/useTaskDone";
import { LAYER } from "@/app/components/ui/layers";
import { Avatar } from "@/app/components/ui/display";
import type { TableColumn } from "@/app/contracts/enums";
import type { ITask } from "@/app/interface/ITask";
import { localToday } from "@/lib/boards";
import { commentCount } from "@/lib/commentLine";
import { BULK_COPY } from "@/lib/bulkSelect";
import { descriptionSays, descriptionStart } from "@/lib/descriptionMark";
import { TABLE_COPY, assigneeName, dueText, repeatCell, subtaskCount, type Col, type TableCtx } from "@/lib/tableView";
import { tagsOfRow } from "@/lib/tags";
import { FileMark } from "@/app/components/files/FileMark";
import { summarySays } from "@/lib/fileLine";
import { titleOfLinked } from "@/lib/links";
import { cn } from "@/lib/utils";
import { PriorityPill } from "./PriorityPill";
import { ProjectDot } from "./TableEditors";
import type { CellEdit, TableEdits } from "./useTableEdits";

/** Tags drawn in a cell before "+N". */
const TAGS_IN_CELL = 2;

export const CELL =
  "relative flex h-full shrink-0 items-center overflow-hidden border-r border-border px-2.5 text-[13px] leading-5 text-primary outline-none " +
  "focus:[outline-style:solid] focus:outline-2 focus:-outline-offset-2 focus:outline-focus-ring";
export const CELL_EDITING = "[outline-style:solid] outline-2 -outline-offset-2 outline-focus-ring";
const CHECK_SMALL = "size-9 [&_svg]:size-8";

export interface RowProps {
  task: ITask;
  index: number;
  top: number;
  height: number;
  width: number;
  cols: readonly Col[];
  /** Left edge of each frozen column. */
  lefts: ReadonlyMap<TableColumn, number>;
  gutter: number;
  edge: boolean;
  ctx: TableCtx;
  me: string;
  phone: boolean;
  colors: ReadonlyMap<string, string | null>;
  /** The column with the ring, when it is on this row. */
  active: TableColumn | null;
  editing: TableColumn | null;
  titleInput: ReactNode;
  edits: TableEdits;
  lockOf: (task: ITask, col: TableColumn) => string | null;
  selected: boolean;
  selecting: boolean;
  /** `range`: with Shift, everything from the last one picked. */
  onSelect: (range: boolean) => void;
  /** After an action on several tasks: it wasn't saved, or can't be deleted. */
  note?: RowNote;
  /** Its place is held while it is being changed. */
  lingering: boolean;
  onHold: (ms?: number) => void;
  onOpen: () => void;
}

export function TableRow(p: RowProps) {
  const { task } = p;
  const [hint, setHint] = useState<DOMRect | null>(null);
  const done = useTaskDone(task);
  const star = useTaskStar(task);
  const complete = task.status === "Complete";
  const check = (
    <DoneCheck
      done={complete}
      title={task.title}
      tabIndex={-1}
      disabled={!!p.lockOf(task, "done")}
      className={p.phone ? "-ml-2 [&_svg]:size-9" : CHECK_SMALL}
      onToggle={() => {
        done.toggle(() => p.onHold(HOLD_DONE_MS));
      }}
    />
  );
  return (
    <div
      role="row"
      data-line={task.task_id}
      aria-rowindex={p.index + 2}
      aria-selected={p.selecting ? p.selected : undefined}
      style={{ top: p.top, height: p.height, width: p.width }}
      className={cn(
        "group/row absolute left-0 flex border-b border-border bg-surface-raised hover:bg-accent-subtle",
        (p.selected || (p.lingering && complete)) && "bg-accent-subtle"
      )}
    >
      {p.gutter ? (
        <div role="gridcell" aria-label={p.selecting ? undefined : "Select"} style={{ width: p.gutter }} className="sticky left-0 z-[2] flex shrink-0 items-center justify-center bg-inherit">
          <label
            className={cn(
              "grid h-full w-full cursor-pointer place-items-center",
              !p.selecting && !p.selected && "opacity-0 focus-within:opacity-100 group-hover/row:opacity-100 group-focus-within/row:opacity-100"
            )}
          >
            <input type="checkbox" tabIndex={-1} className="peer sr-only" checked={p.selected} onChange={(e) => p.onSelect(!!(e.nativeEvent as MouseEvent).shiftKey)} aria-label={`Select ${task.title}`} />
            <BoxMark on={p.selected} />
          </label>
        </div>
      ) : null}
      {p.cols.map((c) => {
        const edit = p.edits.editOf(task.task_id, c.id);
        const lock = p.lockOf(task, c.id);
        const left = p.lefts.get(c.id);
        return (
          <div
            key={c.id}
            role="gridcell"
            data-col={c.id}
            data-cell=""
            tabIndex={p.active === c.id ? 0 : -1}
            aria-label={cellLabel(task, c, p.ctx, p.me, lock, edit)}
            {...(c.id === "description" && task.description
              ? {
                  onMouseEnter: (e: React.MouseEvent) => setHint(e.currentTarget.getBoundingClientRect()),
                  onMouseLeave: () => setHint(null),
                  onFocus: (e: React.FocusEvent) => setHint(e.currentTarget.getBoundingClientRect()),
                  onBlur: () => setHint(null),
                }
              : {})}
            aria-readonly={lock || c.id === "subtasks" ? true : undefined}
            style={{ width: c.width, left }}
            className={cn(
              CELL,
              c.id === "description" && "cursor-pointer",
              left !== undefined && "sticky z-[2] bg-inherit",
              (c.id === "done" || c.id === "star") && "justify-center border-r-0 px-0",
              c.id === "title" && p.edge && "shadow-[6px_0_8px_-6px_rgb(0_0_0/.25)]",
              edit?.state === "failed" && "[outline-style:dashed] outline-2 -outline-offset-2 outline-border-strong",
              p.editing === c.id && CELL_EDITING
            )}
          >
            {c.id === "done" ? (
              check
            ) : c.id === "star" ? (
              <StarButton
                taskId={task.task_id}
                title={task.title}
                starred={star.starred}
                tabIndex={-1}
                className="size-9"
                onToggle={() => {
                  p.onHold();
                  star.toggle();
                }}
              />
            ) : c.id === "title" ? (
              <>
                {p.phone ? check : null}
                {p.titleInput ?? (
                  <>
                    <span data-fit="" title={task.title} className={cn("min-w-0 flex-1 truncate", p.selected && "font-bold", complete && "text-secondary line-through")}>
                      {task.title}
                    </span>
                    {p.note === "locked" ? (
                      <span title={BULK_COPY.cantDelete} className="ml-1.5 shrink-0">
                        <Lock aria-hidden="true" strokeWidth={2} className="size-3.5" />
                        <span className="sr-only">{BULK_COPY.cantDelete}</span>
                      </span>
                    ) : p.note ? (
                      <span className="ml-1.5 shrink-0 font-semibold">{BULK_COPY.notSaved}</span>
                    ) : null}
                    {!p.phone && !p.selecting && edit?.state !== "failed" ? (
                      <button
                        type="button"
                        tabIndex={-1}
                        aria-label={`Open ${task.title}`}
                        title="Open (Ctrl+Enter)"
                        onClick={(e) => {
                          e.stopPropagation();
                          p.onOpen();
                        }}
                        className="ml-1 grid size-7 shrink-0 place-items-center rounded-control text-secondary opacity-0 hover:bg-surface-sunken hover:text-primary group-hover/row:opacity-100"
                      >
                        <Maximize2 aria-hidden="true" strokeWidth={2} className="size-3.5" />
                      </button>
                    ) : null}
                  </>
                )}
              </>
            ) : (
              <span data-fit="" className={cn("flex min-w-0 items-center gap-1.5", lock && "text-secondary")}>
                {lock && hasValue(task, c.id) ? <Lock aria-hidden="true" strokeWidth={2} className="size-3 shrink-0" /> : null}
                <CellValue task={task} col={c.id} ctx={p.ctx} me={p.me} colors={p.colors} />
              </span>
            )}
            <SaveMark edit={edit} wide={c.width >= 230} />
          </div>
        );
      })}
      {hint && task.description ? <DescriptionHint at={hint} text={descriptionStart(task.description)} onGone={() => setHint(null)} /> : null}
    </div>
  );
}

/** FEAT-30: the first words of a description, by its cell (a screen reader has them in the cell's name). */
function DescriptionHint({ at, text, onGone }: { at: DOMRect; text: string; onGone: () => void }) {
  useEffect(() => {
    window.addEventListener("scroll", onGone, true);
    return () => window.removeEventListener("scroll", onGone, true);
  });
  const above = at.bottom + 120 > window.innerHeight;
  return createPortal(
    <div
      aria-hidden="true"
      style={{ left: Math.max(8, Math.min(at.left, window.innerWidth - 288)), ...(above ? { bottom: window.innerHeight - at.top + 4 } : { top: at.bottom + 4 }) }}
      className={`pointer-events-none fixed ${LAYER.popover} w-[280px] max-w-[calc(100vw-16px)] break-words rounded-control border border-border bg-surface-raised px-3 py-2 text-[13px] leading-5 text-primary shadow-raised`}
    >
      {text}
    </div>,
    document.body
  );
}

/** A task ticked while the filter would hide it stays this long. */
export const HOLD_DONE_MS = 5_000;

const hasValue = (t: ITask, col: TableColumn) => (col === "project" ? !!t.project_id : col === "due" ? !!t.due_date : false);

/** What a screen reader hears on a cell: "Due date, Mon, Jan 4". */
function cellLabel(t: ITask, c: Col, ctx: TableCtx, me: string, lock: string | null, edit: CellEdit | undefined): string {
  const tail = `${lock && c.id !== "assignee" ? ", locked" : ""}${edit?.state === "failed" ? `, ${TABLE_COPY.failed}` : ""}`;
  const say = (v: string | null | undefined) => `${c.label}, ${v || "empty"}${tail}`;
  switch (c.id) {
    case "done":
      return say(t.status === "Complete" ? "done" : "not done");
    case "star":
      return say(t.starred ? "starred" : "not starred");
    case "title":
      return say(t.title);
    case "project":
      return say(t.project_id ? (ctx.projects.get(t.project_id) ?? t.project_title) : TABLE_COPY.noProject);
    case "priority":
      return say(t.priority);
    case "due": {
      const d = dueText(t, ctx);
      return say(d.late ? `overdue, ${d.text}` : d.text);
    }
    case "tags":
      return say(
        tagsOfRow(t, ctx.tags)
          .map((x) => x.name)
          .join(", ")
      );
    case "assignee":
      return say(assigneeName(t, me));
    case "subtasks": {
      const s = subtaskCount(t);
      return say(s && `${s.done} of ${s.total} done`);
    }
    case "repeat":
      return say(repeatCell(t, localToday(ctx)));
    case "comments":
      return say(t.comments ? commentCount(t.comments) : null);
    case "files":
      return say(t.files?.count ? summarySays(t.files) : null);
    case "after":
      return say(t.links?.after.map(titleOfLinked).join(", "));
    case "description":
      return say(t.description ? `${descriptionSays(t.description)}: ${descriptionStart(t.description)}` : null);
  }
}

function CellValue({ task, col, ctx, me, colors }: { task: ITask; col: TableColumn; ctx: TableCtx; me: string; colors: ReadonlyMap<string, string | null> }) {
  switch (col) {
    case "project": {
      if (!task.project_id) return null;
      const title = ctx.projects.get(task.project_id) ?? task.project_title ?? "";
      return (
        <>
          <ProjectDot color={colors.get(task.project_id)} />
          <span title={title} className="truncate text-secondary">
            {title}
          </span>
        </>
      );
    }
    case "priority":
      return <PriorityPill priority={task.priority} />;
    case "due": {
      const d = dueText(task, ctx);
      if (d.late)
        return (
          <>
            <CircleAlert aria-hidden="true" strokeWidth={2} className="size-3.5 shrink-0" />
            <b className="font-bold">Overdue</b>
            <span className="truncate">{d.text}</span>
          </>
        );
      return <span className={cn("truncate", !task.due_date && "text-secondary")}>{d.text}</span>;
    }
    case "tags": {
      const tags = tagsOfRow(task, ctx.tags);
      return (
        <>
          {tags.slice(0, TAGS_IN_CELL).map((t) => (
            <span key={t.id} title={t.name} className="inline-flex min-w-0 items-center gap-1 text-secondary">
              <TagDot color={t.color} />
              <span className="truncate">{t.name}</span>
            </span>
          ))}
          {tags.length > TAGS_IN_CELL ? <span className="shrink-0 text-secondary">+{tags.length - TAGS_IN_CELL}</span> : null}
        </>
      );
    }
    case "assignee": {
      const name = assigneeName(task, me);
      return name ? (
        <>
          <Avatar name={task.assignee_username ?? name} className="size-[22px] text-[9px]" />
          <span title={name} className="truncate">
            {name}
          </span>
        </>
      ) : null;
    }
    case "subtasks": {
      const s = subtaskCount(task);
      return s ? <span className="tabular-nums text-secondary">{`${s.done}/${s.total}`}</span> : null;
    }
    case "repeat": {
      const words = repeatCell(task, localToday(ctx));
      return words ? (
        <>
          <Repeat aria-hidden="true" strokeWidth={2} className="size-3.5 shrink-0 text-secondary" />
          <span title={words} className="truncate">
            {words}
          </span>
        </>
      ) : null;
    }
    case "comments":
      return task.comments ? (
        <>
          <MessageSquare aria-hidden="true" strokeWidth={2} className={cn("size-3.5 shrink-0", task.comments.unread ? "fill-current" : "text-secondary")} />
          <span className={cn("truncate tabular-nums", task.comments.unread ? "font-bold" : "text-secondary")}>{commentCount(task.comments)}</span>
        </>
      ) : null;
    case "files":
      return <FileMark files={task.files} />;
    case "description":
      return task.description ? (
        <FileText aria-hidden="true" strokeWidth={2} className="size-4 shrink-0 text-secondary" />
      ) : (
        <span aria-hidden="true" className="text-secondary">
          —
        </span>
      );
    case "after": {
      const [first, ...more] = task.links?.after ?? [];
      return first ? (
        <>
          <span title={titleOfLinked(first)} className={cn("truncate", (first.done || first.trashed) && "text-secondary line-through")}>
            {titleOfLinked(first)}
          </span>
          {more.length ? <span className="shrink-0 text-secondary">+{more.length}</span> : null}
        </>
      ) : (
        <span aria-hidden="true" className="text-secondary">
          —
        </span>
      );
    }
    default:
      return null;
  }
}

/** "✓ Saved" for a moment; "Couldn't save · Try again" until it is sent again. Narrow cells keep the icon. */
function SaveMark({ edit, wide }: { edit: CellEdit | undefined; wide: boolean }) {
  if (edit?.state === "saved")
    return (
      <span className="pointer-events-none absolute inset-y-px right-px flex items-center gap-1 bg-inherit pl-1.5 pr-2 text-xs text-secondary">
        <Check aria-hidden="true" strokeWidth={2.5} className="size-3.5" />
        {wide ? TABLE_COPY.saved : null}
      </span>
    );
  if (edit?.state === "failed")
    return (
      <span className="absolute inset-y-0.5 right-0.5 flex items-center gap-1 bg-inherit pl-1.5 pr-1.5 text-xs text-primary">
        {wide ? `${TABLE_COPY.failed} · ` : null}
        <button
          type="button"
          tabIndex={-1}
          aria-label={`${TABLE_COPY.failed}. ${TABLE_COPY.tryAgain}`}
          title={`${TABLE_COPY.failed}. ${TABLE_COPY.tryAgain}`}
          onClick={(e) => {
            e.stopPropagation();
            edit.run();
          }}
          className="inline-flex min-h-7 items-center rounded-control px-0.5 font-semibold underline underline-offset-2"
        >
          {wide ? TABLE_COPY.tryAgain : <RotateCcw aria-hidden="true" strokeWidth={2.5} className="size-3.5" />}
        </button>
      </span>
    );
  return null;
}
