import { useCallback, useEffect, useState, useRef, useMemo } from 'react';
import { CheckCircleIcon, TrashIcon } from './icons/AppIcons';
import { isUserFacing } from "@/lib/apiClient";
import { focusFallback } from "@/lib/focusFallback";
import { useCreateSubTask, useDeleteSubTask, useSetSubTaskStatus } from "@/lib/query/mutations";
import { failureOf } from "@/lib/query/unwrap";
import { ITask } from "../interface/ITask";
import { ISubTask } from '../interface/ISubTask';
import { toCreateSubTaskRequest } from '../contracts/mappers';
import { FormikErrors, useFormik } from 'formik';
import { createSubTaskSchema } from '../schemas/createSubTaskSchema';
import { ISubTaskFormValues } from '../interface/forms/ISubTaskFormValues';
import InputBox from './inputBox';
import AssigneeChip from './tasks/AssigneeChip';
import { canDeleteTask } from './tasks/assignee';
import { useTaskDone } from './tasks/useTaskDone';
import { DoneCheck } from './ui/DoneCheck';
import { doneTitleClasses } from './ui/doneMoment';
import { StarButton } from './stars/StarButton';
import { useTaskStar } from './stars/useTaskStar';
import { PILL_BASE, PILL_PRIORITY, ROW_PRIORITY_EDGE } from './dashboard/dashClasses';
import { Clock, Repeat } from 'lucide-react';
import { copyDue } from '@/lib/repeating';

/** UX-06: on a device without hover (phones, tablets) the hover-only Delete button is always shown. */
export const TOUCH_SHOWS = "[@media(hover:none)]:opacity-100";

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
}

export function TaskItem({ 
  task, 
  handleUpdateTask, 
  handleDeleteTask,
  notify,
  handleDeleteRecurringTasks,
  subTasks,
  showSubtasks = false,
  onToggleSubtasks
}: TaskItemProps) {
  // Server data goes through mutations: optimistic status, per-parent serialization
  // (scope) and invalidation live in lib/query. This component keeps no request state.
  const setSubTaskStatus = useSetSubTaskStatus(task.task_id);
  const createSubTask = useCreateSubTask(task.task_id);
  const deleteSubTask = useDeleteSubTask(task.task_id);
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [isAddingSubtask, setIsAddingSubtask] = useState(false);
  const subtaskInputRef = useRef<HTMLInputElement>(null);
  // Focus lands here if deleting a subtask removes the button that was focused.
  const titleRef = useRef<HTMLButtonElement>(null);
  const isComplete = task.status === "Complete"; // already optimistic when a toggle is pending
  // R1: the task's own check is the done moment (Complete → "Done. That's N today." with Undo).
  const taskDone = useTaskDone(task, { onError: (message) => notify?.(message, 'error') });
  const isUpdating = setSubTaskStatus.isPending || taskDone.pending;
  // FEAT-22: my own star; `S` on the row toggles it.
  const star = useTaskStar(task);
  const hasSubtasks = subTasks && subTasks.length > 0;

  const initialValues = useMemo<ISubTaskFormValues>(
    () => ({
      title: "",
      task_id: task.task_id,
      due_date: null,
      status: "Pending",
    }),
    [task.task_id]
  );
  
  const {
    setFieldValue,
    validateForm,
    errors,
    values,
    setSubmitting,
  } = useFormik({
    initialValues,
    enableReinitialize: true,
    validationSchema: createSubTaskSchema,
    validateOnChange: false, // Disable real-time validation
    validateOnBlur: false,
    onSubmit: async (values: ISubTaskFormValues) => {
      handleSubmitForm(values);
    },
  });

  const handleSubmitForm = async (formValues: ISubTaskFormValues) => {
    const validationErrors: FormikErrors<ISubTaskFormValues> = await validateForm(formValues);
    if (Object.keys(validationErrors).length === 0) {
      createSubTask.mutate(toCreateSubTaskRequest(formValues), {
        onSuccess: () => {
          notify?.('Subtask added successfully', 'success');
          // Clear the input for the next subtask and keep it focused for rapid entry
          setFieldValue('title', '');
          subtaskInputRef.current?.focus();
        },
        onError: (error) => {
          const failure = failureOf(error);
          if (isUserFacing(failure)) {
            notify?.(failure.kind === 'api' ? failure.message : 'Failed to create subtask', 'error');
          }
        },
      });
    }
    setSubmitting(false);
  };

  // Focus the input when adding a new subtask
  useEffect(() => {
    if (isAddingSubtask && subtaskInputRef.current) {
      subtaskInputRef.current.focus();
    }
  }, [isAddingSubtask]);


  const handleDeleteSub = useCallback((taskSubInstance_id: string) => {
    if (deleteSubTask.isPending) return;
    deleteSubTask.mutate(taskSubInstance_id, {
      onSuccess: () => {
        focusFallback(titleRef);
        notify?.('SubTask deleted successfully', 'success');
      },
      onError: (error) => {
        const failure = failureOf(error);
        if (isUserFacing(failure)) notify?.(`Delete failed: ${failure.message}`, 'error');
      },
    });
  }, [deleteSubTask, notify]);

  const handleCheckToggle = useCallback((e: React.SyntheticEvent, type: 'task' | 'subtask', subtaskId?: string) => {
    e.stopPropagation();
    // The checkbox is disabled while pending; this guards rapid double clicks.
    if (isUpdating) return;

    const itemType = 'Subtask';
    const newStatus = subTasks?.find(st => st.taskSubInstance_id === subtaskId)?.status === "Complete" ? "Pending" : "Complete";
    const statusText = newStatus === "Complete" ? "completed" : "marked as pending";

    const audio = new Audio('/soundfx/3.mp3');
    audio.play().catch(error => console.warn('Audio playback failed:', error));

    const handlers = {
      onSuccess: () => notify?.(`${itemType} ${statusText} successfully!`, 'success'),
      onError: (error: unknown) => {
        const failure = failureOf(error);
        if (!isUserFacing(failure)) return;
        const parentStage = (error as { stage?: string }).stage === 'parent';
        notify?.(parentStage ? 'Subtask updated, but the task status could not be updated.' : failure.message, 'error');
      },
    };

    if (type === 'task') {
      taskDone.toggle();
    } else {
      if (!subtaskId) return;
      setSubTaskStatus.mutate({ taskId: task.task_id, subtaskId, to: newStatus }, handlers);
    }
  }, [isUpdating, task.task_id, subTasks, notify, setSubTaskStatus, taskDone]);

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
        className={`flex flex-row w-full min-h-[46px] items-center rounded-[var(--dash-row-r)] hover:bg-th-row-hover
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
            const audio = new Audio('/soundfx/3.mp3');
            audio.play().catch(error => console.warn('Audio playback failed:', error));
            taskDone.toggle();
          }} />
        </span>
        <StarButton taskId={task.task_id} title={task.title} starred={star.starred} onToggle={star.toggle} className="-mx-3" />
        
        <div className="flex flex-col flex-1 min-w-0">
          <div className="flex items-center justify-between w-full">
            <div className="flex flex-col items-start">
              <div className="flex items-center gap-2 max-w-full">
              <button
                type="button"
                ref={titleRef}
                onClick={(e) => {
                  e.stopPropagation();
                  handleUpdateTask();
                }}
                className={`flex-1 text-[15px] leading-[22px] text-start ${task.status === 'Complete'
                ? doneTitleClasses(true)
                : `text-th-task ${doneTitleClasses(false)}`}`}>
                {task.title}
              </button>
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
              {task.description && (
                <p className="text-xs text-th-ink-faint truncate">
                  {task.description}
                </p>
              )}
              <AssigneeChip task={task} />
            </div>
            <div className="flex flex-row gap-2">            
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
                  title="Delete task"
                >
                  <TrashIcon size={20} className="text-th-danger-t" />
                </button>
              )}
              <div className="flex items-center space-x-2 ml-2">
                <button 
                  onClick={(e) => {
                    e.stopPropagation();
                    onToggleSubtasks?.(task.task_id);
                    if (!showSubtasks) {
                      setIsAddingSubtask(true);
                    }
                  }}
                  className={`p-1 -mr-2 ${hasSubtasks ? 'text-th-ink-mid' : 'text-th-ico-faint hover:text-th-ink-mid'}`}
                  aria-label={showSubtasks ? 'Hide subtasks' : 'Show subtasks'}
                >
                  <svg 
                    className={`w-4 h-4 transform transition-transform ${showSubtasks ? 'rotate-180' : ''}`} 
                    fill="none" 
                    viewBox="0 0 24 24" 
                    stroke="currentColor"
                  >
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                  </svg>
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Subtasks Section */}
      {showSubtasks && (
        <div className="ml-8 pl-2 border-l-2 border-th-rule">
          {/* Subtasks List */}
          {hasSubtasks && subTasks.map((subtask) => (
            <div key={subtask.taskSubInstance_id} className="flex items-center py-1 px-3">
              <div className="group w-6 h-6 relative">
                <input
                  type="checkbox"
                  id={`subtask-${subtask.taskSubInstance_id}`}
                  checked={subtask.status === 'Complete'}
                  onChange={(e) => handleCheckToggle(e, 'subtask', subtask.taskSubInstance_id)}
                  onClick={e => e.stopPropagation()}
                  className="peer appearance-none w-full h-full cursor-pointer"
                  aria-label={subtask.status === 'Complete' ? 'Mark subtask as pending' : 'Mark subtask as complete'}
                />
                <div className="absolute inset-0 rounded-full border-[2px] border-solid border-th-check-ring peer-checked:border-0 group-hover:border-0 pointer-events-none" />
                <div className="absolute inset-0 flex items-center justify-center opacity-0 group-hover:opacity-100 peer-checked:opacity-100 pointer-events-none">
                  <CheckCircleIcon size={26} className="text-th-check-fill" />
                </div>
              </div>
              <span className={`text-sm ml-2 flex-1 text-start ${subtask.status === 'Complete'
                ? 'line-through text-th-done-ink'
                : 'text-th-task'}`}>
                {subtask.title}
              </span>
              <button 
                className="text-th-ink-faint hover:text-th-ink-mid p-1 -mr-2"
                onClick={(e) => {
                  e.stopPropagation();
                  handleDeleteSub(subtask.taskSubInstance_id)
                }}
                title="Delete subtask"
              >
                <svg 
                  className="w-4 h-4" 
                  fill="none" 
                  viewBox="0 0 24 24" 
                  stroke="currentColor"
                >
                  <path 
                    strokeLinecap="round" 
                    strokeLinejoin="round" 
                    strokeWidth={2} 
                    d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" 
                  />
                </svg>
              </button>
            </div>
          ))}
          
          {/* Add Subtask Input */}
          <div className="px-3 py-2">
            <div className="flex items-center gap-2">
              <InputBox
                ref={subtaskInputRef}
                type="text"
                placeholder="Enter subtask title"
                value={{ name: values.title }}
                onChange={(e) => setFieldValue("title", e.target.value)}
                isLabelVisible={false}
                error={errors.title}
                customClass="fade-in-delay-1"
                onKeyDown={(e) => {
                  e.stopPropagation(); // Prevent event from bubbling up
                  if (e.key === 'Enter' && values.title.trim()) {
                    e.preventDefault(); // Prevent form submission if inside a form
                    handleSubmitForm({
                      ...values,
                      title: values.title.trim()
                    });
                  } else if (e.key === 'Escape') {
                    e.preventDefault();
                    setFieldValue('title', '');
                    setIsAddingSubtask(false);
                  }
                }}
                onBlur={() => {
                  if (!values.title.trim()) {
                    setIsAddingSubtask(false);
                  }
                }}
              />
              {isAddingSubtask && (
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    setIsAddingSubtask(false);
                    setFieldValue('title', '');
                  }}
                  className="text-th-ink-faint hover:text-th-ink-mid"
                  aria-label="Cancel adding subtask"
                >
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                  </svg>
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}