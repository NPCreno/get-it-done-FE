"use client";
import { useState } from "react";
import { ChevronDown, Ellipsis } from "lucide-react";
import { useSelectRow } from "@/app/components/bulk/SelectParts";
import { useSelect } from "@/app/components/bulk/useBulkSelect";
import { CommentCount } from "@/app/components/comments/CommentLine";
import { AddFileMenuItem } from "@/app/components/files/AddFileMenuItem";
import { FileMark } from "@/app/components/files/FileMark";
import { LinkMenuItems } from "@/app/components/links/LinkMenuItems";
import { TaskKeyItems } from "@/app/components/shortcuts/TaskKeyItems";
import { LinkTag } from "@/app/components/links/LinkTag";
import { CommentsMenuItem } from "@/app/components/comments/CommentsMenuItem";
import { StarButton } from "@/app/components/stars/StarButton";
import { TaskTags } from "@/app/components/tags/TaskTags";
import { useTaskStar } from "@/app/components/stars/useTaskStar";
import type { ProjectTask } from "@/app/contracts/responses";
import type { ITask } from "@/app/interface/ITask";
import type { ToastController } from "@/hooks/toastController";
import { useTaskDone } from "@/app/components/tasks/useTaskDone";
import { Button } from "@/app/components/ui/button";
import { DoneCheck } from "@/app/components/ui/DoneCheck";
import { NOT_DUE_CHECK, doneTitleClasses } from "@/app/components/ui/doneMoment";
import { Menu, MenuItem, MenuSeparator } from "@/app/components/ui/menu";
import { canDeleteTask } from "@/app/components/tasks/assignee";
import { subtaskText } from "@/lib/boards";
import {
  BOARD_REPEAT_PREVIEW,
  REPEAT_COPY,
  allDoneLine,
  collapseKey,
  doneToday,
  openToday,
  readCollapsed,
  repeatFinished,
  localDate,
  repeatMeta,
  repeatView,
  sortRepeating,
  writeCollapsed,
  type RepeatRow,
} from "@/lib/repeating";
import { pinStarred } from "@/lib/stars";
import { cn } from "@/lib/utils";
import { MissedChip, RepeatBadge, RepeatFinished, RepeatProgress, useFinishedMessage, type RepeatTask } from "@/app/components/repeating/RepeatingParts";
import type { CardActions } from "./BoardCard";

/**
 * BUG-10 B on Boards (BD-Boards): a pinned block on top of a column that has repeating tasks. Header
 * "REPEATING · 1 due · 4", compact rows, "Show 1 more". It ignores Sort but follows the filters (the column
 * passes the rows that pass). Its collapsed state is kept per column; on a phone it starts collapsed.
 */
export function BoardRepeatBlock({
  boardId,
  boardTitle,
  rows,
  all,
  filtered,
  phone,
  toast,
  actionsFor,
  onTicked,
}: {
  boardId: string;
  boardTitle: string;
  rows: readonly RepeatRow<ProjectTask>[];
  all: readonly RepeatRow<ProjectTask>[];
  filtered: boolean;
  phone: boolean;
  toast: ToastController | null;
  actionsFor: (task: ProjectTask) => CardActions;
  /** FEAT-25: today's copy was ticked;*/
  onTicked: (task: ProjectTask) => void;
}) {
  const key = collapseKey("board", boardId);
  const [folded, setCollapsed] = useState(() => readCollapsed(key, phone));
  const [unfolded, setExpanded] = useState(false);
  // FEAT-28: every row shows while tasks are being selected.
  const selecting = !!useSelect()?.on;
  const collapsed = folded && !selecting;
  const expanded = unfolded || selecting;
  // A filter that leaves no repeating row hides the block (e.g. Due: No date).
  if (all.length === 0 || (filtered && rows.length === 0)) return null;
  const sorted = pinStarred(sortRepeating(rows));
  const view = repeatView(sorted, expanded, BOARD_REPEAT_PREVIEW, "");
  const due = all.filter(openToday).length;
  // The message of a repeat that just finished needs its row.
  const done = !selecting && !filtered && !rows.some(repeatFinished) ? allDoneLine(all) : null;
  const listId = `board-rep-${boardId}`;
  const toggle = () =>
    setCollapsed((c) => {
      writeCollapsed(key, !c);
      return !c;
    });

  return (
    <section aria-label={`${boardTitle} repeating tasks`} className="rounded-card border border-border bg-surface-raised">
      <div className="flex min-h-11 items-center gap-1 pl-3 pr-0.5">
        <p className="min-w-0 flex-1 truncate font-body text-xs font-bold uppercase leading-4 tracking-[.06em] text-secondary">
          {REPEAT_COPY.heading}
          <span className="normal-case tracking-normal">{` · ${due} due · ${all.length}`}</span>
        </p>
        <Button
          variant="ghost"
          size="icon"
          disabled={selecting}
          aria-expanded={!collapsed}
          aria-controls={listId}
          aria-label={collapsed ? `Show ${boardTitle} repeating tasks` : `Hide ${boardTitle} repeating tasks`}
          onClick={toggle}
        >
          <ChevronDown aria-hidden="true" strokeWidth={2} className={cn("transition-transform", collapsed && "-rotate-90")} />
        </Button>
      </div>
      {collapsed ? null : done ? (
        <p id={listId} className="border-t border-border px-3 py-2.5 text-sm leading-5 text-secondary">
          {done}
        </p>
      ) : (
        <ul id={listId}>
          {view.shown.map((task) => (
            <BoardRepeatRow key={task.task_id} task={task as RepeatTask} actions={actionsFor(task)} toast={toast} onTicked={onTicked} />
          ))}
          {view.toggle && !selecting ? (
            <li className="flex min-h-11 items-center border-t border-border pl-3">
              <Button variant="text" aria-expanded={expanded} onClick={() => setExpanded((e) => !e)}>
                {view.toggle}
              </Button>
            </li>
          ) : null}
        </ul>
      )}
    </section>
  );
}

function BoardRepeatRow({
  task,
  actions,
  toast,
  onTicked,
}: {
  task: RepeatTask;
  actions: CardActions;
  toast: ToastController | null;
  onTicked: (task: ProjectTask) => void;
}) {
  const doneHook = useTaskDone(task as ITask, { onError: (m) => toast?.error("Something Went Wrong", m) });
  const star = useTaskStar(task as ITask, undefined, actions.onEdit);
  const select = useSelectRow(task);
  const due = task.repeat.due_today;
  const isDone = due && (doneHook.done || doneToday(task));
  const meta = repeatMeta(task, undefined, localDate());
  const subs = subtaskText({ subInstances: task.subInstances ?? [] });
  const finished = useFinishedMessage(repeatFinished(task));
  const toggle = () => {
    doneHook.toggle(() => !isDone && onTicked(task as ProjectTask));
  };
  if (finished) return <RepeatFinished task={task} />;
  return (
    // eslint-disable-next-line jsx-a11y/no-noninteractive-element-interactions -- the keys of a task work anywhere on its row
    <li {...select.props} tabIndex={-1} className={cn("flex min-h-[52px] items-center gap-1 border-t border-border py-1 pl-1 pr-0.5 focus-visible:[outline-style:solid] focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-focus-ring", select.className, "data-[picked]:last:rounded-b-card")} data-task-id={task.task_id} onKeyDown={star.onKeyDown}>
      {select.on ? (
        select.box
      ) : due ? (
        <DoneCheck done={isDone} title={task.title} disabled={doneHook.pending} onToggle={toggle} />
      ) : (
        <span className="grid size-11 shrink-0 place-items-center" title={REPEAT_COPY.notDueHint}>
          <button
            type="button"
            disabled
            aria-label={`${task.title}: not due today`}
            className={NOT_DUE_CHECK}
          />
        </span>
      )}
      <div className="min-w-0 flex-1 [container:repeat/inline-size]">
        <p data-row-title="" className={cn("truncate text-sm font-bold leading-5", doneTitleClasses(isDone))}>{task.title}</p>
        <div className="flex flex-wrap items-center gap-x-1.5 text-xs leading-4 text-secondary">
          <RepeatBadge task={task} />
          <RepeatProgress task={task} />
          <span className={cn(meta.accent && "font-bold text-accent-text")}>{meta.text}</span>
          {subs ? (
            <>
              <span aria-hidden="true">·</span>
              <span aria-label={`Subtasks ${subs}`}>{subs}</span>
            </>
          ) : null}
          <FileMark files={task.files} />
          <TaskTags task={task} small />
          <CommentCount task={task} onOpenTask={actions.onEdit} />
          {task.links ? <LinkTag task={task} now={new Date()} /> : null}
        </div>
      </div>
      {select.note}
      {select.on ? null : <>
      <MissedChip task={task} toast={toast} />
      <StarButton taskId={task.task_id} title={task.title} starred={star.starred} onToggle={star.toggle} />
      <Menu
        trigger={
          <Button variant="ghost" size="icon" aria-label={`Options for ${task.title}`} className="text-secondary">
            <Ellipsis aria-hidden="true" strokeWidth={2} />
          </Button>
        }
      >
        {select.menu}
        <MenuItem onSelect={actions.onEdit}>Edit</MenuItem>
        <TaskKeyItems task={task} />
        <CommentsMenuItem task={task} onOpenTask={actions.onEdit} />
        <LinkMenuItems task={task} />
        <AddFileMenuItem task={task as ITask} onOpenTask={actions.onEdit} />
        {canDeleteTask(task) ? (
          <>
            <MenuSeparator />
            <MenuItem destructive shortcut="trash" onSelect={actions.onDelete}>
              Delete
            </MenuItem>
          </>
        ) : null}
      </Menu>
      </>}
    </li>
  );
}
