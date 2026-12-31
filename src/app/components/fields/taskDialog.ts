import { cn } from "@/lib/utils";
import { LAYER } from "@/app/components/ui/layers";

/*
 * R5 (board 14): the "Add new task" dialog's copy, order and class strings, pure so they are tested.
 * Below 600 px wide (the board's container query) the dialog is a bottom sheet.
 */

export interface TaskDialogCopy {
  title: string;
  description: string;
  submit: string;
}

/** Create is the board's copy; edit (not drawn) is the plan's proposal. */
export function taskDialogCopy(isUpdate: boolean): TaskDialogCopy {
  return isUpdate
    ? { title: "Edit task", description: "Change the details, then save.", submit: "Save changes" }
    : { title: "Add new task", description: "Create a new task to track your work.", submit: "Create task" };
}

export const TASK_FIELD_COPY = {
  title: { label: "Task title", placeholder: "Enter task title" },
  description: { label: "Description (optional)", placeholder: "Add any details you'll want later" },
  priority: { label: "Priority", placeholder: "Select priority" },
  project: { label: "Project (optional)", placeholder: "Select project" },
  status: { label: "Status", placeholder: "Select status" },
  due: { label: "Due date (optional)", placeholder: "Select date and time" },
  repeatTitle: "Repeat this task",
  repeatLine: "Daily, weekly or monthly.",
  repeatEvery: { label: "Repeat every", placeholder: "Select how often" },
  repeatDays: { label: "Repeat days", placeholder: "Select repeat days" },
  start: { label: "Start date", placeholder: "Select start date" },
  end: { label: "End date (optional)", placeholder: "Select end date" },
  cancel: "Cancel",
} as const;

/** The form's fields in the order they are drawn; a failed Create focuses the first one with an error. */
export const TASK_FIELD_ORDER = [
  "title",
  "description",
  "priority",
  "project",
  "status",
  "due_date",
  "repeat_every",
  "repeat_days",
  "start_date",
  "end_date",
] as const;

export type TaskFieldName = (typeof TASK_FIELD_ORDER)[number];

/** The first field (in drawn order) that has an error, or null. */
export function firstInvalidField(errors: Partial<Record<string, unknown>>): TaskFieldName | null {
  return TASK_FIELD_ORDER.find((f) => {
    const e = errors[f];
    return Array.isArray(e) ? e.length > 0 : !!e;
  }) ?? null;
}

/* Below 600 px the dialog is a bottom sheet. Class names are written out in full: Tailwind cannot see a
 * class assembled from a template string, so a `${prefix}w-full` would never be generated. */
export const TASK_DIALOG_CLASSES = {
  /** The scrim; centres the dialog with 40 px above and below, or holds the sheet at the bottom. */
  overlay: cn(
    `fixed inset-0 ${LAYER.dialog} grid place-items-center overflow-y-auto bg-scrim px-4 py-10`,
    "data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=open]:fade-in-0 data-[state=closed]:fade-out-0 duration-slow",
    "max-[599px]:items-end max-[599px]:justify-items-stretch max-[599px]:px-0 max-[599px]:pb-0 max-[599px]:pt-6"
  ),
  /** 560 px, raised, radius 14 (theme), elevation 2; the sheet is full width with the top corners only. */
  content: cn(
    "flex max-h-[calc(100dvh-80px)] w-[560px] max-w-full flex-col rounded-card border border-border bg-surface-raised font-body text-primary shadow-overlay",
    "data-[state=open]:animate-in data-[state=open]:zoom-in-[.98] motion-reduce:data-[state=open]:zoom-in-100 duration-slow",
    "max-[599px]:max-h-[calc(100dvh-24px)] max-[599px]:w-full max-[599px]:rounded-b-none max-[599px]:border-x-0 max-[599px]:border-b-0",
    "max-[599px]:data-[state=open]:zoom-in-100 max-[599px]:data-[state=open]:slide-in-from-bottom motion-reduce:data-[state=open]:slide-in-from-bottom-0"
  ),
  /** FEAT-24: the scrim is already there, and the pop-up grows into the form (200 ms). */
  grownOverlay: "data-[state=open]:animate-none",
  grown: "duration-200 data-[state=open]:zoom-in-95 motion-reduce:animate-none max-[599px]:data-[state=open]:slide-in-from-bottom-4",
  header: cn("flex shrink-0 items-start justify-between gap-3 pb-1 pl-6 pr-3 pt-5", "max-[599px]:pl-4 max-[599px]:pr-2 max-[599px]:pt-4"),
  title: "font-heading text-xl leading-[26px] tracking-[-.01em] [font-weight:var(--w-heading)]",
  description: "font-body text-sm leading-5 text-secondary",
  /** The form scrolls inside the dialog when it is taller than the screen; header and footer stay. */
  body: cn("flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto px-6 pb-2 pt-4", "max-[599px]:px-4"),
  /** Two columns from 600 px, stacked below. */
  two: "grid gap-4 min-[600px]:grid-cols-2",
  repeatRow: "flex items-center justify-between gap-4 border-t border-border py-[14px]",
  repeatBody: "flex flex-col gap-4 pb-2",
  /** Stacked full width with the primary on top below 600 px; right-aligned from 600 px. */
  footer: cn(
    "flex shrink-0 flex-col-reverse gap-2 border-t border-border px-6 pb-5 pt-4",
    "min-[600px]:flex-row min-[600px]:justify-end",
    "max-[599px]:px-4 max-[599px]:pt-3"
  ),
  footerButton: "w-full min-[600px]:w-auto",
} as const;
