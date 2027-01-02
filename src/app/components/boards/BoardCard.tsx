"use client";
import { forwardRef } from "react";
import dynamic from "next/dynamic";
import { useSortable } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { Clock, Ellipsis, ListChecks } from "lucide-react";
import { useSelectRow } from "@/app/components/bulk/SelectParts";
import { canDeleteTask } from "@/app/components/tasks/assignee";
import { useTaskDone } from "@/app/components/tasks/useTaskDone";
import { Button } from "@/app/components/ui/button";
import { DoneCheck } from "@/app/components/ui/DoneCheck";
import { doneTitleClasses } from "@/app/components/ui/doneMoment";
import { Avatar } from "@/app/components/ui/display";
import { Menu, MenuItem, MenuSeparator } from "@/app/components/ui/menu";
import type { ITask } from "@/app/interface/ITask";
import { CommentCount } from "@/app/components/comments/CommentLine";
import { CommentsMenuItem } from "@/app/components/comments/CommentsMenuItem";
import { AddFileMenuItem } from "@/app/components/files/AddFileMenuItem";
import { LinkMenuItems } from "@/app/components/links/LinkMenuItems";
import { FileMark } from "@/app/components/files/FileMark";
import { DescriptionMark } from "@/app/components/richText/DescriptionMark";
import { StarButton } from "@/app/components/stars/StarButton";
import { TaskTags } from "@/app/components/tags/TaskTags";
import { useTaskStar } from "@/app/components/stars/useTaskStar";
import type { ProjectTask } from "@/app/contracts/responses";
import { BOARD_COPY, cardDueText, isOverdue, subtaskText, type BoardCtx } from "@/lib/boards";
import { cardName } from "@/lib/links";
import { cn } from "@/lib/utils";

/** FEAT-32: loaded with the first card that has a link. */
const LinkTag = dynamic(() => import("@/app/components/links/LinkTag").then((m) => m.LinkTag), { ssr: false });

export interface CardActions {
  /** Null when the card can't go that way (top or bottom, or a sort other than Manual). */
  onMoveUp: (() => void) | null;
  onMoveDown: (() => void) | null;
  /** Null when this card can't leave its board (only its creator can move it). */
  onMoveTo: (() => void) | null;
  onEdit: () => void;
  onDelete: () => void;
}

const META = "flex flex-wrap items-center gap-x-3 gap-y-1 text-sm leading-5 text-secondary";
const PRIORITY_TEXT: Record<ProjectTask["priority"], string> = { High: "High", Medium: "Medium", Low: "Low" };
export const KEY_HINT_ID = "board-card-keys";

/** The face of a card, shared by the list and the drag picture. */
export const CardFace = forwardRef<
  HTMLLIElement,
  {
    task: ProjectTask;
    ctx: BoardCtx;
    shared: boolean;
    done: boolean;
    /** FEAT-29: "Open task" in the comments. */
    onOpenTask?: () => void;
    check: React.ReactNode;
    /** FEAT-22: top right, before the options. */
    star?: React.ReactNode;
    menu?: React.ReactNode;
    /** FEAT-28: "Not saved" or a lock, after an action on several cards. */
    note?: React.ReactNode;
    className?: string;
    style?: React.CSSProperties;
  } & Omit<React.HTMLAttributes<HTMLLIElement>, "style">
>(({ task, ctx, shared, done, onOpenTask, check, star, menu, note, className, style, ...rest }, ref) => {
  const due = cardDueText(task, ctx);
  const late = isOverdue(task, ctx.now);
  const subs = subtaskText(task);
  return (
    <li
      ref={ref}
      style={style}
      className={cn(
        "flex items-start gap-1 rounded-card border border-border bg-surface-raised py-1.5 pl-1 pr-1 text-primary",
        "focus-visible:[outline-style:solid] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus-ring",
        className
      )}
      {...rest}
    >
      {check}
      <div className="min-w-0 flex-1 py-2">
        <p data-row-title="" className={cn("break-words leading-6", doneTitleClasses(done))}>{task.title}</p>
        <div className={META}>
          <span className={cn(task.priority === "High" && "font-bold text-primary")}>{PRIORITY_TEXT[task.priority]}</span>
          {due ? (
            <span className="inline-flex items-center gap-1">
              {late ? <Clock aria-hidden="true" strokeWidth={2} className="size-4 shrink-0" /> : null}
              {due}
            </span>
          ) : null}
          {subs ? (
            <span className="inline-flex items-center gap-1" aria-label={`Subtasks ${subs} done`}>
              <ListChecks aria-hidden="true" strokeWidth={2} className="size-4 shrink-0" />
              {subs}
            </span>
          ) : null}
          <DescriptionMark text={task.description} count />
          <FileMark files={task.files} />
          <TaskTags task={task} small />
          <CommentCount task={task} onOpenTask={onOpenTask} />
          {task.links ? <LinkTag task={task} now={ctx.now} /> : null}
          {note}
          {shared && task.assignee_id ? (
            <Avatar
              size="sm"
              name={task.assignee_username ?? "?"}
              label={task.assignee_id === ctx.userId ? "Assigned to you" : `Assigned to ${task.assignee_username ?? "a member"}`}
            />
          ) : null}
        </div>
      </div>
      {star}
      {menu}
    </li>
  );
});
CardFace.displayName = "CardFace";

/**
 * A board card (handover): check, title, priority, due ("Overdue · Mon", "Today", "Fri"), subtasks "1/4" and the
 * assignee's initial. Pointer drag moves it (dnd-kit). Focused, it takes Alt ↑ / Alt ↓ (move), M (move to
 * board), E (edit), S (star), C (comments), L (links) and Delete; the options menu has the same.
 */
export function BoardCard({
  task,
  boardId,
  ctx,
  shared,
  dragEnabled,
  actions,
  onTicked,
  onStatusError,
}: {
  task: ProjectTask;
  boardId: string;
  ctx: BoardCtx;
  shared: boolean;
  dragEnabled: boolean;
  actions: CardActions;
  /** A card was ticked done; `before` is its status until then. */
  onTicked: (taskId: string, before: ProjectTask["status"]) => void;
  onStatusError: (message: string) => void;
}) {
  const done = useTaskDone(task, { onError: onStatusError });
  const star = useTaskStar(task);
  const sortable = useSortable({ id: task.task_id, data: { boardId }, disabled: !dragEnabled });
  const style: React.CSSProperties = {
    transform: CSS.Translate.toString(sortable.transform),
    transition: sortable.transition,
  };
  const canDelete = canDeleteTask(task);
  // Its box takes the place of the check, the star and the options while cards are being selected.
  const select = useSelectRow(task);

  const onKeyDown = (e: React.KeyboardEvent<HTMLLIElement>) => {
    star.onKeyDown(e);
    if (e.defaultPrevented) return;
    if (e.altKey && e.key === "ArrowUp" && actions.onMoveUp) {
      e.preventDefault();
      actions.onMoveUp();
      return;
    }
    if (e.altKey && e.key === "ArrowDown" && actions.onMoveDown) {
      e.preventDefault();
      actions.onMoveDown();
      return;
    }
    // Letter keys only on the card itself, never while a button inside it has focus.
    if (e.target !== e.currentTarget || e.altKey || e.ctrlKey || e.metaKey) return;
    const k = e.key.toLowerCase();
    if (k === "m" && actions.onMoveTo) {
      e.preventDefault();
      actions.onMoveTo();
    } else if (k === "e") {
      e.preventDefault();
      actions.onEdit();
    } else if ((e.key === "Delete" || e.key === "Backspace") && canDelete) {
      e.preventDefault();
      actions.onDelete();
    }
  };

  return (
    <CardFace
      ref={sortable.setNodeRef}
      task={task}
      ctx={ctx}
      shared={shared}
      done={done.done}
      onOpenTask={actions.onEdit}
      style={style}
      tabIndex={0}
      aria-label={cardName(task)}
      aria-describedby={KEY_HINT_ID}
      data-task-id={task.task_id}
      onKeyDown={onKeyDown}
      {...select.props}
      className={cn(dragEnabled && "touch-manipulation", sortable.isDragging && "opacity-40", select.className, "data-[picked]:[border-color:var(--text-primary)] data-[picked]:[box-shadow:0_0_0_1px_var(--text-primary)]")}
      {...(dragEnabled ? sortable.listeners : {})}
      note={select.note}
      check={select.on ? select.box : (
        <DoneCheck
          done={done.done}
          title={task.title}
          disabled={done.pending}
          onToggle={() => {
            done.toggle(() => onTicked(task.task_id, task.status));
          }}
        />
      )}
      star={select.on ? null : <StarButton taskId={task.task_id} title={task.title} starred={star.starred} onToggle={star.toggle} />}
      menu={select.on ? null : (
        <Menu
          trigger={
            <Button variant="ghost" size="icon" aria-label={`Options for ${task.title}`} className="text-secondary">
              <Ellipsis aria-hidden="true" strokeWidth={2} />
            </Button>
          }
        >
          {select.menu}
          <MenuItem disabled={!actions.onMoveUp} onSelect={() => actions.onMoveUp?.()}>
            <span className="flex-1">{BOARD_COPY.moveUp}</span>
            <kbd className="text-xs text-secondary">Alt ↑</kbd>
          </MenuItem>
          <MenuItem disabled={!actions.onMoveDown} onSelect={() => actions.onMoveDown?.()}>
            <span className="flex-1">{BOARD_COPY.moveDown}</span>
            <kbd className="text-xs text-secondary">Alt ↓</kbd>
          </MenuItem>
          <MenuItem disabled={!actions.onMoveTo} onSelect={() => actions.onMoveTo?.()}>
            <span className="flex-1">{BOARD_COPY.moveTo}</span>
            <kbd className="text-xs text-secondary">M</kbd>
          </MenuItem>
          <MenuItem onSelect={actions.onEdit}>
            <span className="flex-1">{BOARD_COPY.edit}</span>
            <kbd className="text-xs text-secondary">E</kbd>
          </MenuItem>
          <CommentsMenuItem task={task} onOpenTask={actions.onEdit} hint="C" />
          <LinkMenuItems task={task} hint="L" />
          <AddFileMenuItem task={task as ITask} onOpenTask={actions.onEdit} />
          {canDelete ? (
            <>
              <MenuSeparator />
              <MenuItem destructive onSelect={actions.onDelete}>
                <span className="flex-1">{BOARD_COPY.delete}</span>
                <kbd className="text-xs">Del</kbd>
              </MenuItem>
            </>
          ) : null}
        </Menu>
      )}
    />
  );
}

/** A completed card under "Completed (n)": the filled check sets it back to Pending. */
export function DoneCard({ task, ctx, shared, onStatusError }: { task: ProjectTask; ctx: BoardCtx; shared: boolean; onStatusError: (m: string) => void }) {
  const done = useTaskDone(task, { onError: onStatusError });
  const star = useTaskStar(task);
  return (
    <CardFace
      task={task}
      ctx={ctx}
      shared={shared}
      done={done.done}
      data-task-id={task.task_id}
      check={<DoneCheck done={done.done} title={task.title} disabled={done.pending} onToggle={() => done.toggle()} />}
      star={<StarButton taskId={task.task_id} title={task.title} starred={star.starred} onToggle={star.toggle} />}
    />
  );
}
