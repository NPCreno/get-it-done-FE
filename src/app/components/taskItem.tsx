import { useCallback, useState, useRef } from 'react';
import { ChevronDown, ListChecks, Plus } from "lucide-react";
import { TrashIcon } from './icons/AppIcons';
import { focusFallback } from "@/lib/focusFallback";
import { ITask } from "../interface/ITask";
import { ISubTask } from '../interface/ISubTask';
import { SubtaskList } from './subtasks/SubtaskList';
import { subtaskProgress } from './subtasks/subtaskModel';
import { useSelect } from './bulk/useBulkSelect';
import AssigneeChip from './tasks/AssigneeChip';
import { canDeleteTask } from './tasks/assignee';
import { useTaskDone } from './tasks/useTaskDone';
import { DoneCheck } from './ui/DoneCheck';
import { doneTitleClasses } from './ui/doneMoment';
import { TaskLine } from './links/TaskLine';
import { StarButton } from './stars/StarButton';
import { useTaskStar } from './stars/useTaskStar';
import { FileMark } from './files/FileMark';
import { DescriptionMark } from './richText/DescriptionMark';
import { TaskTags } from './tags/TaskTags';
import { PILL_BASE, PILL_PRIORITY, ROW_PRIORITY_EDGE } from './dashboard/dashClasses';
import { Clock, Repeat } from 'lucide-react';
import { copyDue } from '@/lib/repeating';

/** UX-06: on a device without hover (phones, tablets) the hover-only Delete button is always shown. */
export const TOUCH_SHOWS = "[@media(hover:none)]:opacity-100";
/** Hidden buttons take no room from the title: on hover they lie over the row's end. Touch has them in the row. */
const FLOATS =
  "absolute -bottom-1.5 z-[1] rounded-full px-2 py-1.5 [@media(hover:none)]:static [@media(hover:none)]:py-0 [@media(hover:none)]:bg-transparent [@media(hover:none)]:px-0";

interface TaskItemProps {
  task: ITask;
  handleUpdateTask: () => void;
  /** BUG-05: asks first (`useTaskDelete().requestDelete`); the title goes into the confirm. */
  handleDeleteTask: (taskId: string, title: string) => void;
  handleDeleteRecurringTasks: (taskTemplate_id: string, taskId: string, title?: string) => void;
  /** Toast only. */
  notify?: (message: string, type: 'info' | 'success' | 'error' | 'warning') => void;
  subTasks?: ISubTask[] | null;
  showSubtasks?: boolean;
  onToggleSubtasks?: (taskId: string) => void;
  /** UX-09: called as the check marks the task done, so the list keeps the row while the ripple plays. */
  onTicked?: (taskId: string) => void;
}

export function TaskItem({ 
  task, 
  handleUpdateTask, 
  handleDeleteTask,
  notify,
  handleDeleteRecurringTasks,
  subTasks,
  showSubtasks = false,
  onToggleSubtasks,
  onTicked
}: TaskItemProps) {
  // Server data goes through mutations: optimistic status, per-parent serialization
  // (scope) and invalidation live in lib/query. This component keeps no request state.
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  // SUB-01: "+ Subtask" on a row with none opens the list with the add field focused.
  const [startAdding, setStartAdding] = useState(false);
  const [subPending, setSubPending] = useState(false);
  // Focus lands here if deleting a subtask removes the button that was focused.
  const titleRef = useRef<HTMLButtonElement>(null);
  const isComplete = task.status === "Complete"; // already optimistic when a toggle is pending
  // R1: the task's own check is the done moment (Complete → "Done. That's N today." with Undo).
  const taskDone = useTaskDone(task, { onError: (message) => notify?.(message, 'error') });
  const isUpdating = subPending || taskDone.pending;
  const progress = subtaskProgress(subTasks);
  const onSubError = useCallback((message: string) => notify?.(message, 'error'), [notify]);
  const onSubRemoved = useCallback(() => focusFallback(titleRef), []);
  const addToggleRef = useRef<HTMLButtonElement>(null);
  // With no subtasks, closing the add field folds the row back up and returns focus to "+ Subtask".
  const onAddClosed = useCallback(() => {
    setStartAdding(false);
    if (progress) return false;
    onToggleSubtasks?.(task.task_id);
    requestAnimationFrame(() => addToggleRef.current?.focus());
    return true;
  }, [progress, onToggleSubtasks, task.task_id]);
  // FEAT-22: my own star; my key on the row toggles it.
  const star = useTaskStar(task);
  // FEAT-28: while tasks are being selected a click picks the row, so its other tools wait.
  const selecting = !!useSelect()?.on;

  // R6 board 18 `.tr` and `.pr`: the priority edge (Classic) and the pill, from the --dash-* tokens.
  const priorityColor = ROW_PRIORITY_EDGE[task.priority as string] ?? '';
  // Visible text next to the title so priority never depends on colour alone.
  const priorityChipColor = PILL_PRIORITY[task.priority as string];
  // Dec 24 feedback: a repeating copy says which day it is due, so today's copy, a missed one and tomorrow's
  // (same title) can be told apart.
  const repeatDue = task.template_id ? copyDue(task.due_date) : null;

  return (
    <div className="w-full">
      {/* The row is clickable for the mouse; the title button is the keyboard and screen-reader control. */}
      <div 
        role="presentation"
        tabIndex={-1}
        data-row-focus=""
        className={`focus-visible:[outline-style:solid] focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-focus-ring flex flex-row w-full min-h-[46px] items-center rounded-[var(--dash-row-r)] ${selecting ? "" : "hover:bg-th-row-hover"}
          cursor-pointer gap-3 pl-[var(--dash-row-pl)] pr-[var(--dash-row-pr)] py-[var(--dash-row-py)] border-solid [border-left-width:var(--dash-row-bl)] ${priorityColor}`}
        onClick={() => {
          handleUpdateTask();
        }}
        onKeyDown={star.onKeyDown}
        onMouseEnter={() => setShowDeleteModal(true)} 
        onMouseLeave={() => setShowDeleteModal(false)}
        onFocus={() => setShowDeleteModal(true)}
        onBlur={(e) => {
          if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setShowDeleteModal(false);
        }}
      >
        {/* R1 the done moment (board 02): a 44 px check; its click never opens the editor. */}
        <span role="presentation" className="-ml-2.5 flex items-center justify-center" onClick={(e) => e.stopPropagation()}>
          <DoneCheck done={isComplete} title={task.title} disabled={isUpdating} onToggle={() => {
            if (isUpdating) return;
            const play = () => void new Audio('/soundfx/3.mp3').play().catch(error => console.warn('Audio playback failed:', error));
            if (isComplete) play();
            taskDone.toggle(() => {
              play();
              onTicked?.(task.task_id);
            });
          }} />
        </span>
        <StarButton taskId={task.task_id} title={task.title} starred={star.starred} onToggle={star.toggle} className="-mx-3" />
        
        <div className="flex flex-col flex-1 min-w-0">
          <div className="flex items-center justify-between gap-2 w-full">
            <div className="flex min-w-0 flex-1 flex-col items-start">
              <div className="flex items-center gap-2 max-w-full">
              <button
                type="button"
                ref={titleRef}
                data-row-open=""
                data-row-title=""
                onClick={(e) => {
                  e.stopPropagation();
                  handleUpdateTask();
                }}
                className={`min-w-0 flex-1 break-words text-[15px] leading-[22px] text-start ${task.status === 'Complete'
                ? doneTitleClasses(true)
                : `text-th-task ${doneTitleClasses(false)}`}`}>
                {task.title}
                <DescriptionMark text={task.description} className="ml-1.5 align-[-2px]" />
              </button>
              <FileMark files={task.files} />
              {priorityChipColor && (
                <span className={`${PILL_BASE} ${priorityChipColor}`}>
                  {task.priority}
                </span>
              )}
              </div>
              {repeatDue && (
                <p className="inline-flex items-center gap-1 text-xs leading-4 text-th-ink-sub">
                  <Repeat aria-hidden="true" strokeWidth={2.5} className="size-3 shrink-0" />
                  <span className="sr-only">Repeats. </span>
                  {repeatDue.late ? <Clock aria-hidden="true" strokeWidth={2} className="size-3 shrink-0" /> : null}
                  <span className={repeatDue.late ? 'font-semibold' : undefined}>{repeatDue.text}</span>
                </p>
              )}
              <TaskTags task={task} className="mt-0.5" />
              <AssigneeChip task={task} />
              <TaskLine task={task} onOpenTask={handleUpdateTask} className="!text-xs" />
            </div>
            {selecting ? null : (
            <div className="relative flex shrink-0 flex-row items-center gap-2 self-stretch">
              <span
                className={`flex items-center gap-2 ${progress || !showSubtasks ? `${FLOATS} ${progress ? "right-full" : "right-0"}` : ""} ${showDeleteModal ? "bg-surface-raised shadow-raised [@media(hover:none)]:shadow-none" : ""}`}
              >
              {/* FEAT-09: the server decides who may delete (the owner, or the task's creator).
                  BUG-05: always mounted (shown on hover or focus), so focus can return to it when
                  the confirm closes. UX-06: a touch screen has no hover, so there it always shows. */}
              {canDeleteTask(task) && (
                <button
                  type="button"
                  aria-label={`Delete task ${task.title}`}
                  className={`-m-1.5 cursor-pointer p-1.5 transition-opacity ${showDeleteModal ? "opacity-100" : `opacity-0 focus-visible:opacity-100 ${TOUCH_SHOWS}`}`}
                  onClick={(e) => {
                    e.stopPropagation();
                    // Both paths ask first: "this one or all" for a recurring task, otherwise the
                    // BUG-05 confirm.
                    if (task.template_id) handleDeleteRecurringTasks(task.template_id, task.task_id, task.title);
                    else handleDeleteTask(task.task_id, task.title);
                  }}
                  data-key="trash"
                >
                  <TrashIcon size={20} className="text-th-danger-t" />
                </button>
              )}
              {/* SUB-01: the count is the toggle ("2/5"), so a row shows it has subtasks without opening.
                  With none, "+ Subtask" shows on hover or focus (always on touch) and opens the add field. */}
              {!progress && (
                <button
                  ref={addToggleRef}
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setStartAdding(true);
                    if (!showSubtasks) onToggleSubtasks?.(task.task_id);
                  }}
                  aria-label={`Add a subtask to ${task.title}`}
                  className={`-my-1 inline-flex min-h-9 items-center gap-1 self-center rounded-full px-2 text-xs font-semibold leading-4 text-secondary transition-opacity hover:bg-surface-sunken ${showDeleteModal || showSubtasks ? "opacity-100" : `opacity-0 focus-visible:opacity-100 ${TOUCH_SHOWS}`}`}
                >
                  <Plus aria-hidden="true" className="size-4" />
                  {/* A phone has no room for the word: the label stays in aria-label. */}
                  <span className="[@media(hover:none)]:max-sm:hidden">Subtask</span>
                </button>
              )}
              </span>
              {progress && (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setStartAdding(false);
                    onToggleSubtasks?.(task.task_id);
                  }}
                  aria-expanded={showSubtasks}
                  aria-label={`Subtasks, ${progress.words}. ${showSubtasks ? 'Hide' : 'Show'}`}
                  className={`-my-1 inline-flex min-h-9 items-center gap-1 self-center rounded-full px-2 text-xs font-semibold leading-4 ${progress.allDone ? 'text-success' : 'text-secondary'} hover:bg-surface-sunken`}
                >
                  <ListChecks aria-hidden="true" className="size-4" />
                  <span>{progress.text}</span>
                  <ChevronDown aria-hidden="true" className={`size-4 transition-transform duration-fast ${showSubtasks ? 'rotate-180' : ''}`} />
                </button>
              )}
            </div>
            )}
          </div>
        </div>
      </div>

      {/* SUB-01: the subtasks, nested under the row */}
      {showSubtasks && (
        <SubtaskList
          taskId={task.task_id}
          taskTitle={task.title}
          subtasks={subTasks ?? []}
          startAdding={startAdding || !progress}
          onError={onSubError}
          onPendingChange={setSubPending}
          onRemoved={onSubRemoved}
          onAddClosed={onAddClosed}
        />
      )}
    </div>
  );
}