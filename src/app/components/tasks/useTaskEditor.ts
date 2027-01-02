"use client";
import { useFormik } from "formik";
import { useCallback, useRef, useState } from "react";
import { getTaskRepeat } from "@/app/api/taskRequests";
import { useFormState } from "@/app/context/FormProvider";
import { toCreateTaskRequest, toUpdateTaskRequest } from "@/app/contracts/mappers";
import type { ITask } from "@/app/interface/ITask";
import type { ITaskFormErrors } from "@/app/interface/forms/ITaskFormErrors";
import type { ITaskFormValues } from "@/app/interface/forms/ITaskFormValues";
import type { ToastController } from "@/hooks/toastController";
import { useCreateTask, useSetTaskAssignee, useSetTaskRepeat, useUpdateTask } from "@/lib/query/mutations";
import { useSetTaskTags, useTags } from "@/lib/query/tags";
import { settled } from "@/lib/query/unwrap";
import { lazySchema } from "@/lib/lazySchema";
import { draftOf, newDraft, planRepeat, repeatChange, type RepeatContext } from "@/lib/repeatDraft";
import { localDate } from "@/lib/repeating";
import { sameTags, tagsOfRow } from "@/lib/tags";
import { assigneeChange, UNASSIGNED } from "./assignee";
import { outcomeOf, outcomeOfException, outcomeOfUpdate, showToast, type SaveMode } from "./taskSaveOutcome";

const validate = lazySchema<ITaskFormValues>(() => import("@/app/schemas/createTaskSchema").then((m) => m.createTaskSchema));

/** UX-06: the status every new task starts with (the create form doesn't ask). */
export const NEW_TASK_STATUS = "Pending";

const initialValues = (): ITaskFormValues => ({
  title: "",
  description: "",
  due_date: null,
  start_date: null,
  project_id: "",
  project_title: "",
  project_color: "",
  priority: "Low",
  status: "Pending",
  repeat: newDraft("never", localDate()),
  project: "",
  assignee_id: UNASSIGNED,
  tags: [],
});

/**
 * FEAT-25: the Repeat part of the form. Editing, the schedule is read first; the part stays hidden when it can't be
 * read (an older backend) or changed (someone else's task), and on a finished one-off task.
 */
interface RepeatPart {
  state: "ready" | "loading" | "hidden";
  saved: RepeatContext | null;
  /** The due day the editor opened with. */
  due: string | null;
}
const NEW_REPEAT: RepeatPart = { state: "ready", saved: null, due: null };

/** The local day of a form date. */
const dayOf = (iso: string | null | undefined): string | null => (iso ? localDate(new Date(iso)) : null);

export interface OpenTaskEditor {
  mode: SaveMode;
  /** The task being edited (update mode). */
  task?: ITask;
  /** The project a created task belongs to. Replaced on every open; never carried over. */
  projectId?: string;
  /** BUG-10: "+ New repeating" opens the creator with Repeat on Daily. */
  recurring?: boolean;
  /** FEAT-24: what quick add understood; the project can still be changed. */
  prefill?: Pick<ITaskFormValues, "title" | "description" | "priority" | "due_date" | "project_id" | "tags">;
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
  const setRepeat = useSetTaskRepeat();
  const setTags = useSetTaskTags();
  const { tags: allTags } = useTags();
  const [repeatPart, setRepeatPart] = useState<RepeatPart>(NEW_REPEAT);
  const [attempt, setAttempt] = useState(0);
  // Which opening a schedule was read for; a late answer to an earlier one is dropped.
  const opening = useRef(0);
  const [session, setSession] = useState<{ open: boolean; mode: SaveMode; task: ITask | null; projectId: string | undefined; tags: string[] }>({
    open: false,
    mode: "create",
    task: null,
    projectId: undefined,
    tags: [],
  });
  const [isLoading, setIsLoading] = useState(false);

  const { values, errors, handleChange, setFieldValue, setFieldError, validateForm, resetForm, setSubmitting } =
    useFormik<ITaskFormValues>({
      initialValues: initialValues(),
      validate,
      validateOnChange: false, // no real-time validation
      validateOnBlur: false,
      onSubmit: () => undefined, // saves go through `submit`
    });

  /** Editing: reads how the task repeats and fills the form's Repeat part in. */
  const loadRepeat = useCallback(
    async (task: ITask) => {
      const mine = ++opening.current;
      let due = dayOf(task.due_date);
      setRepeatPart({ state: "loading", saved: null, due });
      const answer = await getTaskRepeat(task.task_id);
      if (mine !== opening.current) return;
      const r = answer.ok ? answer.data : null;
      if (!r?.can_edit || (r.rrule === null && task.status === "Complete")) return setRepeatPart({ state: "hidden", saved: null, due });
      due = r.date ?? due;
      const saved = { rrule: r.rrule, minStart: r.min_start, done: r.done, counted: r.counted };
      void setFieldValue("repeat", draftOf(saved.rrule, due ?? saved.minStart));
      setRepeatPart({ state: "ready", saved, due });
    },
    [setFieldValue]
  );

  const open = useCallback(
    ({ mode, task, projectId, recurring, prefill }: OpenTaskEditor) => {
      const edited = mode === "update" ? task ?? null : null;
      const tags = edited ? tagsOfRow(edited, allTags).map((t) => t.name) : [];
      resetForm({
        values: edited
          ? {
              ...initialValues(),
              title: edited.title || "",
              // FEAT-30: the description saves on its own (EditorDescription), so it isn't in this form.
              priority: edited.priority || "",
              status: edited.status || "",
              due_date: edited.due_date || null,
              start_date: edited.start_date ?? null,
              project_id: edited.project_id || "",
              assignee_id: edited.assignee_id ?? UNASSIGNED,
              tags,
            }
          : // R5 (board 14): a new task starts with Priority unset ("Select priority"). UX-06: a new task is
            // always Pending, so the creator has no Status field. UX-08: opened from a project, the task
            // starts in that project.
            {
              ...initialValues(),
              repeat: newDraft(recurring ? "daily" : "never", localDate()),
              priority: "",
              status: NEW_TASK_STATUS,
              project_id: projectId ?? "",
              ...prefill,
            },
      });
      setSelectedTaskData(edited);
      setSession({ open: true, mode, task: edited, projectId, tags });
      setAttempt(0);
      if (edited) void loadRepeat(edited);
      else {
        opening.current++;
        setRepeatPart(NEW_REPEAT);
      }
    },
    [resetForm, setSelectedTaskData, loadRepeat, allTags]
  );

  const close = useCallback(() => {
    opening.current++;
    resetForm({ values: initialValues() }); // values, errors and touched
    setSelectedTaskData(null);
    setSession({ open: false, mode: "create", task: null, projectId: undefined, tags: [] });
  }, [resetForm, setSelectedTaskData]);

  // FEAT-25: the schedule the form describes now, and (editing) what saving would change about it.
  const today = localDate();
  // An untouched due date is the day it was saved as, whatever zone this device is in.
  const due = session.task && values.due_date === (session.task.due_date || null) ? repeatPart.due : dayOf(values.due_date);
  const { state: repeatState, saved } = repeatPart;
  const plan = planRepeat(values.repeat, due, today, saved);
  const change = session.mode === "update" && repeatState === "ready" && saved ? repeatChange(plan, saved, due !== repeatPart.due) : null;

  /** FEAT-29: editing, whether anything here differs from the task as it was opened. */
  const was = session.task;
  const dirty =
    session.mode === "update" &&
    !!was &&
    (values.title !== (was.title || "") ||
      values.priority !== (was.priority || "") ||
      values.status !== (was.status || "") ||
      values.due_date !== (was.due_date || null) ||
      values.start_date !== (was.start_date ?? null) ||
      values.assignee_id !== (was.assignee_id ?? UNASSIGNED) ||
      !sameTags(session.tags, values.tags ?? []) ||
      change !== null);
  const afterSave = useRef<(() => void) | null>(null);

  /** Saves; with something still to fix, resolves to the fields that need it. */
  const submit = async (): Promise<Partial<Record<string, unknown>> | void> => {
    if (!userData) {
      console.error("No User data found");
      return;
    }
    const problem = repeatState === "ready" ? plan.problem : null;
    const invalid = { ...(await validateForm()), ...(problem ? { [problem.field]: problem.message } : {}) };
    if (Object.keys(invalid).length > 0) {
      setAttempt((n) => n + 1);
      setSubmitting(false);
      return invalid;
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
        // FEAT-33: only a start that was or is there is sent; one the due date passed, or of a repeating task, goes.
        const starts = values.repeat.choice === "never" && values.start_date && values.due_date && Date.parse(values.start_date) <= Date.parse(values.due_date);
        const start_date = starts ? values.start_date : was?.start_date ? null : undefined;
        const body = toUpdateTaskRequest({ ...values, start_date });
        // A done copy stays on its day; the new due date is where the schedule goes on.
        if (saved?.rrule && change?.rrule && values.status === "Complete") delete body.due_date;
        result = await settled(updateTask.mutateAsync({ taskId, body }));
        // FEAT-09: the assignee has its own route, called after the fields and only when it changed.
        const who = assigneeChange(session.task?.assignee_id, values.assignee_id, session.task?.project_id);
        const assigned =
          result.ok && who.changed && session.task?.project_id
            ? await settled(setAssignee.mutateAsync({ taskId, projectId: session.task.project_id, assigneeId: who.assigneeId }))
            : null;
        const repeated = result.ok && change ? await settled(setRepeat.mutateAsync({ taskId, body: change })) : null;
        const picked = values.tags ?? [];
        const tagged = result.ok && !sameTags(session.tags, picked) ? await settled(setTags.mutateAsync({ taskId, tags: picked })) : null;
        const outcome = outcomeOfUpdate(result, { assignee: assigned, repeat: repeated, tags: tagged });
        showToast(toast, outcome.toast);
        if (outcome.close) {
          close();
          afterSave.current?.();
        }
        return;
      }
      result = await settled(createTask.mutateAsync(toCreateTaskRequest(values, { projectId: session.projectId, repeat: plan })));
      const outcome = outcomeOf(session.mode, result);
      showToast(toast, outcome.toast);
      if (outcome.close) close();
    } catch (error) {
      showToast(toast, outcomeOfException(error).toast);
    } finally {
      setIsLoading(false);
      setSubmitting(false);
    }
  };

  /** Saves, and goes on with `then` only when that worked. */
  const saveThen = async (then: () => void): Promise<void> => {
    afterSave.current = then;
    await submit();
    afterSave.current = null;
  };

  // UX-08: the Project field is fixed when the dialog was opened from a project, and when editing (the task's
  // project can't change here: the update body has no project).
  const projectLocked = session.mode === "update" ? Boolean(session.task?.project_id) : Boolean(session.projectId);

  // FEAT-09: the project the assignee is chosen from. Edit: the task's own (it can't move here).
  const assigneeProjectId =
    session.mode === "update" ? session.task?.project_id || undefined : session.projectId || values.project_id || undefined;

  return {
    isOpen: session.open,
    toast,
    mode: session.mode,
    /** The task being edited, as it was when the editor opened; null while creating. */
    task: session.task,
    isLoading,
    assigneeProjectId,
    projectLocked,
    /** FEAT-25: null when the form has no Repeat part. */
    repeat:
      repeatState === "hidden"
        ? null
        : { draft: values.repeat, plan, due, today, saved, changed: change !== null, loading: repeatState === "loading", attempt },
    /** A new schedule is about to start, so its copies start unassigned. */
    startsRepeating: repeatState === "ready" && plan.rule !== null && !saved?.rrule,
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
    saveThen,
    dirty,
  };
}

export type TaskEditor = ReturnType<typeof useTaskEditor>;
