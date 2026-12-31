"use client";
import { useFormik } from "formik";
import { useCallback, useState } from "react";
import { useFormState } from "@/app/context/FormProvider";
import { toCreateTaskRequest, toUpdateTaskRequest } from "@/app/contracts/mappers";
import { createTaskSchema } from "@/app/schemas/createTaskSchema";
import type { ITask } from "@/app/interface/ITask";
import type { ITaskFormErrors } from "@/app/interface/forms/ITaskFormErrors";
import type { ITaskFormValues } from "@/app/interface/forms/ITaskFormValues";
import type { ToastController } from "@/hooks/toastController";
import { useCreateTask, useSetTaskAssignee, useUpdateTask } from "@/lib/query/mutations";
import { settled } from "@/lib/query/unwrap";
import { assigneeChange, UNASSIGNED } from "./assignee";
import { todayStartIso } from "./taskDefaults";
import { outcomeOf, outcomeOfException, outcomeWithAssignee, showToast, type SaveMode } from "./taskSaveOutcome";

/** UX-06: the status every new task starts with (the create form doesn't ask). */
export const NEW_TASK_STATUS = "Pending";

const INITIAL_VALUES: ITaskFormValues = {
  title: "",
  description: "",
  due_date: null,
  project_id: "",
  project_title: "",
  project_color: "",
  priority: "Low",
  status: "Pending",
  isRecurring: false,
  repeat_every: "",
  repeat_days: [],
  start_date: null,
  end_date: null,
  project: "",
  assignee_id: UNASSIGNED,
};

/** BUG-10: "+ New repeating" starts with Repeat on, daily. */
const REPEAT_ON = { isRecurring: true, repeat_every: "Day" } as const;

export interface OpenTaskEditor {
  mode: SaveMode;
  /** The task being edited (update mode). */
  task?: ITask;
  /** The project a created task belongs to. Replaced on every open; never carried over. */
  projectId?: string;
  /** BUG-10: "+ New repeating" opens the creator with Repeat already on (daily). */
  recurring?: boolean;
  /** FEAT-24: what quick add understood; the project can still be changed. */
  prefill?: Pick<ITaskFormValues, "title" | "description" | "priority" | "due_date" | "project_id">;
}

/**
 * The one entry point for a task editing session. `open` fully initializes (form, edited task,
 * project id and `selectedTaskData`); `close` fully clears them. This hook is the only writer of
 * `selectedTaskData`. The toast controller is the page's own instance.
 */
export function useTaskEditor(toast: ToastController) {
  const { userData, setSelectedTaskData } = useFormState();
  const createTask = useCreateTask();
  const updateTask = useUpdateTask();
  const setAssignee = useSetTaskAssignee();
  const [session, setSession] = useState<{ open: boolean; mode: SaveMode; task: ITask | null; projectId: string | undefined }>({
    open: false,
    mode: "create",
    task: null,
    projectId: undefined,
  });
  const [isLoading, setIsLoading] = useState(false);

  const { values, errors, handleChange, setFieldValue, setFieldError, validateForm, resetForm, setSubmitting } =
    useFormik<ITaskFormValues>({
      initialValues: INITIAL_VALUES,
      validationSchema: createTaskSchema,
      validateOnChange: false, // no real-time validation
      validateOnBlur: false,
      onSubmit: () => undefined, // saves go through `submit`
    });

  const open = useCallback(
    ({ mode, task, projectId, recurring, prefill }: OpenTaskEditor) => {
      const edited = mode === "update" ? task ?? null : null;
      resetForm({
        values: edited
          ? {
              ...INITIAL_VALUES,
              title: edited.title || "",
              description: edited.description || "",
              priority: edited.priority || "",
              status: edited.status || "",
              due_date: edited.due_date || null,
              project_id: edited.project_id || "",
              isRecurring: false,
              assignee_id: edited.assignee_id ?? UNASSIGNED,
            }
          : // R5 (board 14): a new task starts with Priority unset ("Select priority"). UX-06: a new task is
            // always Pending, so the creator has no Status field. UX-08: opened from a project, the task
            // starts in that project; the Start date (required once Repeat is on) starts as today.
            {
              ...INITIAL_VALUES,
              ...(recurring ? REPEAT_ON : {}),
              priority: "",
              status: NEW_TASK_STATUS,
              project_id: projectId ?? "",
              start_date: todayStartIso(),
              ...prefill,
            },
      });
      setSelectedTaskData(edited);
      setSession({ open: true, mode, task: edited, projectId });
    },
    [resetForm, setSelectedTaskData]
  );

  const close = useCallback(() => {
    resetForm({ values: INITIAL_VALUES }); // values, errors and touched
    setSelectedTaskData(null);
    setSession({ open: false, mode: "create", task: null, projectId: undefined });
  }, [resetForm, setSelectedTaskData]);

  const submit = useCallback(async () => {
    if (!userData) {
      console.error("No User data found");
      return;
    }
    const validationErrors = await validateForm(); // also puts the errors on screen
    if (Object.keys(validationErrors).length > 0) {
      setSubmitting(false);
      return;
    }
    setIsLoading(true);
    try {
      let result;
      if (session.mode === "update") {
        const taskId = session.task?.task_id;
        if (!taskId) {
          console.error("No task id to update");
          return;
        }
        result = await settled(updateTask.mutateAsync({ taskId, body: toUpdateTaskRequest(values) }));
        // FEAT-09: the assignee has its own route, called after the fields and only when it changed.
        const change = assigneeChange(session.task?.assignee_id, values.assignee_id, session.task?.project_id);
        const assigned =
          result.ok && change.changed && session.task?.project_id
            ? await settled(setAssignee.mutateAsync({ taskId, projectId: session.task.project_id, assigneeId: change.assigneeId }))
            : null;
        const outcome = outcomeWithAssignee(result, assigned);
        showToast(toast, outcome.toast);
        if (outcome.close) close();
        return;
      }
      result = await settled(createTask.mutateAsync(toCreateTaskRequest(values, { projectId: session.projectId })));
      const outcome = outcomeOf(session.mode, result);
      showToast(toast, outcome.toast);
      if (outcome.close) close();
    } catch (error) {
      showToast(toast, outcomeOfException(error).toast);
    } finally {
      setIsLoading(false);
      setSubmitting(false);
    }
  }, [userData, validateForm, setSubmitting, session, updateTask, setAssignee, createTask, values, toast, close]);

  // UX-08: the Project field is fixed when the dialog was opened from a project, and when editing (the task's
  // project can't change here: the update body has no project).
  const projectLocked = session.mode === "update" ? Boolean(session.task?.project_id) : Boolean(session.projectId);

  // FEAT-09: the project the assignee is chosen from. Edit: the task's own (it can't move here).
  const assigneeProjectId =
    session.mode === "update" ? session.task?.project_id || undefined : session.projectId || values.project_id || undefined;

  return {
    isOpen: session.open,
    mode: session.mode,
    /** The task being edited, as it was when the editor opened; null while creating. */
    task: session.task,
    isLoading,
    assigneeProjectId,
    projectLocked,
    formik: {
      values,
      errors: errors as ITaskFormErrors,
      handleChange,
      setFieldValue,
      setFieldError,
    },
    open,
    close,
    submit,
  };
}

export type TaskEditor = ReturnType<typeof useTaskEditor>;
