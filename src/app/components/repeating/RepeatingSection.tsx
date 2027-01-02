"use client";
import { useRef, useState } from "react";
import { ChevronDown, Ellipsis, Plus } from "lucide-react";
import { PICKED_CORNERS, SelectGroup, useSelectRow } from "@/app/components/bulk/SelectParts";
import { useSelect } from "@/app/components/bulk/useBulkSelect";
import { canDeleteTask } from "@/app/components/tasks/assignee";
import { useTaskDone } from "@/app/components/tasks/useTaskDone";
import { Button } from "@/app/components/ui/button";
import { DoneCheck } from "@/app/components/ui/DoneCheck";
import { NOT_DUE_CHECK, doneTitleClasses } from "@/app/components/ui/doneMoment";
import { Menu, MenuItem, MenuSeparator } from "@/app/components/ui/menu";
import { TaskLine } from "@/app/components/links/TaskLine";
import { CommentsMenuItem } from "@/app/components/comments/CommentsMenuItem";
import { LinkMenuItems } from "@/app/components/links/LinkMenuItems";
import { TaskKeyItems } from "@/app/components/shortcuts/TaskKeyItems";
import { AddFileMenuItem } from "@/app/components/files/AddFileMenuItem";
import { FileMark } from "@/app/components/files/FileMark";
import { DescriptionMark } from "@/app/components/richText/DescriptionMark";
import { StarButton } from "@/app/components/stars/StarButton";
import { PinGap } from "@/app/components/stars/PinnedList";
import { useStarSlide } from "@/app/components/stars/useStarSlide";
import { TaskTags } from "@/app/components/tags/TaskTags";
import { useTaskStar } from "@/app/components/stars/useTaskStar";
import type { ITask } from "@/app/interface/ITask";
import type { ToastController } from "@/hooks/toastController";
import {
  REPEAT_COPY,
  collapseKey,
  doneToday,
  readCollapsed,
  repeatCounts,
  repeatFinished,
  localDate,
  repeatMeta,
  repeatView,
  sortRepeating,
  writeCollapsed,
} from "@/lib/repeating";
import { subtaskText } from "@/lib/boards";
import { pinStarred, splitStarred, starKeyOf } from "@/lib/stars";
import { cn } from "@/lib/utils";
import { sessionsText } from "@/app/components/projects/projectPage";
import { MissedChip, RepeatBadge, RepeatFinished, RepeatProgress, RepeatSubtasks, useFinishedMessage, type RepeatTask } from "./RepeatingParts";

/** Board 09's row, as `OpenTaskRow`: at least 60 px, a 44 px check; padding 6/4/6/8. */
const ROW = "flex min-h-[60px] items-center gap-1.5 py-1.5 pl-2 pr-1";
const META = "flex flex-wrap items-center gap-x-2 gap-y-1 text-sm leading-5 text-secondary";

export interface RepeatRowActions {
  onEdit: (task: ITask) => void;
  onFocus: (task: ITask) => void;
  onDelete: (task: RepeatTask) => void;
  /** FEAT-25: today's copy was ticked. */
  onTicked?: (task: RepeatTask) => void;
}

/**
 * BUG-10 B "Own section" (BD-Project): the project's repeating tasks, one row each, above Up next. The order is
 * fixed (due today and open, done today, not due by date) and ignores any sort. Three show, then
 * "Show N more repeating"; the section collapses, and remembers that per project. UX-08: with no repeating task
 * yet it is just the heading, "None yet" and "+ New repeating" (no list, no collapse button), so the first one
 * can be added.
 */
export function RepeatingSection({
  projectId,
  rows,
  sessions,
  toast,
  actions,
  onNew,
}: {
  projectId: string;
  rows: readonly RepeatTask[];
  sessions: Record<string, number>;
  toast: ToastController | null;
  actions: RepeatRowActions;
  onNew: () => void;
}) {
  const key = collapseKey("page", projectId);
  const [collapsed, setCollapsed] = useState(() => readCollapsed(key, false));
  const [unfolded, setExpanded] = useState(false);
  // FEAT-28: every row shows while tasks are being selected, so none is picked unseen.
  const bulk = useSelect();
  const selecting = !!bulk?.on;
  const expanded = unfolded || selecting;
  // FEAT-22: starred ones first, the fixed order inside both blocks.
  const sorted = pinStarred(sortRepeating(rows));
  const view = repeatView(sorted, expanded);
  const listRef = useRef<HTMLUListElement>(null);
  useStarSlide(listRef, starKeyOf(sorted));
  const shown = splitStarred(view.shown);
  const row = (task: RepeatTask) => (
    <RepeatTaskRow key={task.task_id} task={task} sessions={sessions[task.task_id] ?? 0} toast={toast} actions={actions} />
  );
  const toggle = () => {
    setCollapsed((c) => {
      writeCollapsed(key, !c);
      return !c;
    });
  };
  const listId = `repeating-${projectId}`;
  const empty = rows.length === 0;

  return (
    <section aria-labelledby="repeating-h">
      <div className="mb-2.5 flex min-h-11 items-center gap-2">
        <h2 id="repeating-h" className="font-body text-[13px] font-bold uppercase leading-5 tracking-[.06em] text-secondary">
          {REPEAT_COPY.heading}
        </h2>
        <span className="min-w-0 flex-1 truncate text-sm leading-5 text-secondary">{repeatCounts(sorted)}</span>
        {selecting ? (
          <SelectGroup api={bulk} rows={rows} name={REPEAT_COPY.heading} />
        ) : (
          <Button variant="text" onClick={onNew}>
            <Plus aria-hidden="true" strokeWidth={2} className="!size-4" />
            {REPEAT_COPY.newRepeating}
          </Button>
        )}
        {empty || selecting ? null : (
          <Button
            variant="ghost"
            size="icon"
            aria-expanded={!collapsed}
            aria-controls={listId}
            aria-label={collapsed ? "Show repeating tasks" : "Hide repeating tasks"}
            onClick={toggle}
          >
            <ChevronDown aria-hidden="true" strokeWidth={2} className={cn("transition-transform", collapsed && "-rotate-90")} />
          </Button>
        )}
      </div>
      {(collapsed && !selecting) || empty ? null : (
        <ul id={listId} ref={listRef} className="rounded-card border border-border bg-surface-raised">
          {[
            ...shown.starred.map(row),
            ...(shown.starred.length > 0 && shown.rest.length > 0 ? [<PinGap key="pin-gap" />] : []),
            ...shown.rest.map(row),
          ]}
          {view.toggle && !selecting ? (
            <li className="flex min-h-11 items-center border-t border-border pl-4">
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

/**
 * One repeating row (BD-Rows). Due today: a live check (today only; tick again the same day to undo). Not due:
 * a dashed, disabled check and "Next Thu 17". Meta: badge · when · sessions · "1/3" with a chevron that opens
 * the subtasks. "N missed" sits at the end.
 */
export function RepeatTaskRow({
  task,
  sessions,
  toast,
  actions,
}: {
  task: RepeatTask;
  sessions: number;
  toast: ToastController | null;
  actions: RepeatRowActions;
}) {
  const done = useTaskDone(task, { onError: (m) => toast?.error("Something Went Wrong", m) });
  const star = useTaskStar(task, undefined, () => actions.onEdit(task));
  const select = useSelectRow(task);
  const [open, setOpen] = useState(false);
  const due = task.repeat.due_today;
  const isDone = due && (done.done || doneToday(task));
  const meta = repeatMeta(task, undefined, localDate());
  const subs = subtaskText({ subInstances: task.subInstances ?? [] });
  const subsId = `rsubs-${task.task_id}`;
  const finished = useFinishedMessage(repeatFinished(task));
  const toggle = () => {
    done.toggle(() => !isDone && actions.onTicked?.(task));
  };
  if (finished) return <RepeatFinished task={task} />;

  return (
    // eslint-disable-next-line jsx-a11y/no-noninteractive-element-interactions -- the keys of a task work anywhere on its row
    <li {...select.props} tabIndex={-1} className={cn("border-t border-border first:border-t-0 focus-visible:[outline-style:solid] focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-focus-ring", select.className, PICKED_CORNERS)} data-task-id={task.task_id} onKeyDown={star.onKeyDown}>
      <div className={ROW}>
        {select.box}
        {due ? (
          <DoneCheck done={isDone} title={task.title} disabled={done.pending} onToggle={toggle} />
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
        <StarButton taskId={task.task_id} title={task.title} starred={star.starred} onToggle={star.toggle} />
        <div className="min-w-0 flex-1 py-1">
          <p data-row-title="" className={cn("break-words", doneTitleClasses(isDone))}>{task.title}</p>
          <div className={META}>
            <DescriptionMark text={task.description} />
            <FileMark files={task.files} />
            <RepeatBadge task={task} />
            <RepeatProgress task={task} />
            <span aria-hidden="true" className="max-sm:hidden">·</span>
            <span className={cn(meta.accent && "font-bold text-accent-text")}>{meta.text}</span>
            {sessions > 0 ? (
              <>
                <span aria-hidden="true">·</span>
                <span className="font-bold text-secondary-teal">{sessionsText(sessions)}</span>
              </>
            ) : null}
            {subs ? (
              <>
                <span aria-hidden="true">·</span>
                <button
                  type="button"
                  aria-expanded={open}
                  aria-controls={subsId}
                  aria-label={`Subtasks ${subs}, ${open ? "hide" : "show"}`}
                  onClick={() => setOpen((o) => !o)}
                  className="relative inline-flex items-center gap-0.5 before:absolute before:-inset-3 before:content-[''] hover:text-primary"
                >
                  {subs}
                  <ChevronDown aria-hidden="true" strokeWidth={2} className={cn("size-4 transition-transform", open && "rotate-180")} />
                </button>
              </>
            ) : null}
            <TaskTags task={task} />
          </div>
          <TaskLine task={task} onOpenTask={() => actions.onEdit(task)} />
        </div>
        {select.note}
        <MissedChip task={task} toast={toast} />
        <Menu
          trigger={
            <Button variant="ghost" size="icon" aria-label={`Options for ${task.title}`} className="text-secondary">
              <Ellipsis aria-hidden="true" strokeWidth={2} />
            </Button>
          }
        >
          {select.menu}
          <MenuItem onSelect={() => actions.onEdit(task)}>Edit</MenuItem>
          <TaskKeyItems task={task} />
          <CommentsMenuItem task={task} onOpenTask={() => actions.onEdit(task)} />
          <LinkMenuItems task={task} />
          <AddFileMenuItem task={task as ITask} onOpenTask={() => actions.onEdit(task)} />
          <MenuItem onSelect={() => setOpen((o) => !o)}>{open ? "Hide subtasks" : "Subtasks"}</MenuItem>
          <MenuItem onSelect={() => actions.onFocus(task)}>Focus on this task</MenuItem>
          {canDeleteTask(task) ? (
            <>
              <MenuSeparator />
              <MenuItem destructive shortcut="trash" onSelect={() => actions.onDelete(task)}>
                Delete
              </MenuItem>
            </>
          ) : null}
        </Menu>
      </div>
      {open ? (
        <div id={subsId}>
          <RepeatSubtasks task={task} toast={toast} />
        </div>
      ) : null}
    </li>
  );
}
