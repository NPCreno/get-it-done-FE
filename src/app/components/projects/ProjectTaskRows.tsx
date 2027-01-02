"use client";
import { Clock, Ellipsis } from "lucide-react";
import { PICKED_CORNERS, useSelectRow } from "@/app/components/bulk/SelectParts";
import AssigneeChip from "@/app/components/tasks/AssigneeChip";
import { canDeleteTask } from "@/app/components/tasks/assignee";
import { useTaskDone } from "@/app/components/tasks/useTaskDone";
import { Button } from "@/app/components/ui/button";
import { DoneCheck } from "@/app/components/ui/DoneCheck";
import { doneTitleClasses } from "@/app/components/ui/doneMoment";
import { Menu, MenuItem, MenuSeparator } from "@/app/components/ui/menu";
import { TaskLine } from "@/app/components/links/TaskLine";
import { CommentsMenuItem } from "@/app/components/comments/CommentsMenuItem";
import { LinkMenuItems } from "@/app/components/links/LinkMenuItems";
import { TaskKeyItems } from "@/app/components/shortcuts/TaskKeyItems";
import { AddFileMenuItem } from "@/app/components/files/AddFileMenuItem";
import { FileMark } from "@/app/components/files/FileMark";
import { DescriptionMark } from "@/app/components/richText/DescriptionMark";
import { StarButton } from "@/app/components/stars/StarButton";
import { TaskTags } from "@/app/components/tags/TaskTags";
import { useTaskStar } from "@/app/components/stars/useTaskStar";
import { useMoveToTop, useSortRow } from "@/app/components/sort/SortDnd";
import { SORT_COPY } from "@/lib/taskSort";
import type { ITask } from "@/app/interface/ITask";
import { cn } from "@/lib/utils";
import { progressText, repeatProgress } from "@/lib/repeating";
import { doneLabel, whenLabel } from "@/lib/whenLabel";
import { sessionsText } from "./projectPage";

/** Board 09 `.task`: at least 60 px, a 44 px check, the title and meta, the options button; a rule between rows. */
export const TASK_ROW = "flex min-h-[60px] items-center gap-1.5 border-t border-border py-1.5 pl-1.5 pr-1 first:border-t-0 focus-visible:[outline-style:solid] focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-focus-ring";
const META = "flex flex-wrap gap-x-3 gap-y-1 text-sm leading-5 text-secondary";

export interface OpenRowActions {
  onEdit: (task: ITask) => void;
  onFocus: (task: ITask) => void;
  /** Shared projects only (FEAT-09): opens the editor, where the assignee field is. */
  onAssign?: (task: ITask) => void;
  onDelete: (task: ITask) => void;
}

/** An open task: the done moment's check, the due label (overdue: clock icon, neutral grey), sessions, options. */
export function OpenTaskRow({
  task,
  now,
  sessions,
  shared,
  actions,
  onStatusError,
  onTicked,
}: {
  task: ITask;
  now: Date;
  sessions: number;
  shared: boolean;
  actions: OpenRowActions;
  onStatusError: (message: string) => void;
  /** Called as the check marks it done, so the page holds the row for the done moment. */
  onTicked: (taskId: string) => void;
}) {
  const done = useTaskDone(task, { onError: onStatusError });
  const star = useTaskStar(task, undefined, () => actions.onEdit(task));
  const when = whenLabel(task.due_date, now);
  const sortRow = useSortRow(task.task_id);
  const toTop = useMoveToTop(task.task_id);
  const select = useSelectRow(task);
  return (
    // eslint-disable-next-line jsx-a11y/no-noninteractive-element-interactions -- the keys of a task work anywhere on its row
    <li
      {...sortRow.props}
      {...select.props}
      tabIndex={-1}
      className={cn(TASK_ROW, sortRow.props.className, select.className, PICKED_CORNERS)}
      data-task-id={task.task_id}
      onKeyDown={(e) => {
        star.onKeyDown(e);
        sortRow.props.onKeyDown?.(e);
      }}
    >
      {sortRow.parts}
      {select.box}
      <DoneCheck
        done={done.done}
        title={task.title}
        disabled={done.pending}
        onToggle={() => {
          done.toggle(() => onTicked(task.task_id));
        }}
      />
      <StarButton taskId={task.task_id} title={task.title} starred={star.starred} onToggle={star.toggle} />
      <div className="min-w-0 flex-1 py-1">
        <p data-row-title="" className={cn("break-words", doneTitleClasses(done.done))}>{task.title}</p>
        <div className={META}>
          <DescriptionMark text={task.description} />
          <FileMark files={task.files} />
          <span className="inline-flex items-center gap-1">
            {when.late ? <Clock aria-hidden="true" strokeWidth={2} className="size-4 shrink-0" /> : null}
            {when.text}
          </span>
          {sessions > 0 ? <span className="inline-flex items-center gap-1 font-bold text-secondary-teal">{sessionsText(sessions)}</span> : null}
          <TaskTags task={task} />
          {shared ? <AssigneeChip task={task} /> : null}
        </div>
        <TaskLine task={task} onOpenTask={() => actions.onEdit(task)} />
      </div>
      {select.note}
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
        <AddFileMenuItem task={task} onOpenTask={() => actions.onEdit(task)} />
        <MenuItem onSelect={() => actions.onFocus(task)}>Focus on this task</MenuItem>
        {actions.onAssign ? <MenuItem onSelect={() => actions.onAssign?.(task)}>Assign</MenuItem> : null}
        {sortRow.move && (sortRow.move.up || sortRow.move.down) ? (
          <>
            <MenuSeparator />
            <MenuItem disabled={!sortRow.move.up} onSelect={() => sortRow.move?.up?.()}>
              {SORT_COPY.moveUp}
            </MenuItem>
            <MenuItem disabled={!sortRow.move.down} onSelect={() => sortRow.move?.down?.()}>
              {SORT_COPY.moveDown}
            </MenuItem>
            <MenuItem disabled={!toTop} onSelect={() => toTop?.()}>
              {SORT_COPY.moveTop}
            </MenuItem>
          </>
        ) : null}
        {canDeleteTask(task) ? (
          <>
            <MenuSeparator />
            <MenuItem destructive shortcut="trash" onSelect={() => actions.onDelete(task)}>
              Delete
            </MenuItem>
          </>
        ) : null}
      </Menu>
    </li>
  );
}

/** A done task: the filled check ("Mark not done: …" sets it back to Pending), a struck title, "Done Thu". */
export function DoneTaskRow({ task, now, onStatusError }: { task: ITask; now: Date; onStatusError: (message: string) => void }) {
  const ended = repeatProgress(task);
  const done = useTaskDone(task, { onError: onStatusError });
  const star = useTaskStar(task);
  return (
    // eslint-disable-next-line jsx-a11y/no-noninteractive-element-interactions -- the keys of a task work anywhere on its row
    <li className={TASK_ROW} tabIndex={-1} data-task-id={task.task_id} onKeyDown={star.onKeyDown}>
      <DoneCheck done={done.done} title={task.title} disabled={done.pending} onToggle={() => done.toggle()} />
      <StarButton taskId={task.task_id} title={task.title} starred={star.starred} onToggle={star.toggle} />
      <div className="min-w-0 flex-1 py-1">
        <p className={cn("break-words", doneTitleClasses(done.done))}>{task.title}</p>
        <div className={META}>
          <DescriptionMark text={task.description} />
          <FileMark files={task.files} />
          <span className="inline-flex items-center gap-1">{doneLabel(task.completedAt, now)}</span>
          {/* FEAT-25: a repeat that ended after N times. */}
          {ended ? <span>finished {progressText(ended)}</span> : null}
          <TaskTags task={task} />
        </div>
        <TaskLine task={task} />
      </div>
    </li>
  );
}
