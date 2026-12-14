/**
 * BUG-05: deleting a single task asks first. Pure state and copy for `useTaskDelete`, so the flow
 * is unit-tested without a DOM: request → confirm deletes that task; request → cancel deletes nothing.
 */

export interface PendingDelete {
  taskId: string;
  title: string;
}

export const DELETE_TASK_TITLE = "Delete this task?";
/** UX-06: the task's title shows in the dialog's own card, so the body only says what happens. */
export const DELETE_TASK_BODY = "It comes off your lists, with its subtasks.";

/** Opening the confirm replaces any earlier request (one dialog at a time). */
export function requestDelete(_current: PendingDelete | null, taskId: string, title: string): PendingDelete {
  return { taskId, title };
}

/** Confirm: closes the dialog and says which task to delete. */
export function confirmDelete(current: PendingDelete | null): { next: null; deleteTaskId: string | null } {
  return { next: null, deleteTaskId: current?.taskId ?? null };
}

/** Cancel (button, Esc or a click outside): closes the dialog, deletes nothing. */
export function cancelDelete(): { next: null; deleteTaskId: null } {
  return { next: null, deleteTaskId: null };
}

/** UX-06: a repeating task's delete, "this one or all", picked inside one dialog. */
export type RecurringScope = "one" | "all";

export const RECURRING_DELETE_COPY = {
  title: "Delete a repeating task?",
  body: "Pick what goes.",
  legend: "What to delete",
  oneLabel: "Only this task",
  oneDetail: "The other repeats stay on your lists.",
  allLabel: "This and every repeat",
  allDetail: "Every task from this repeat is removed.",
} as const;

/** The red button says what it will do. */
export function recurringConfirmLabel(scope: RecurringScope): string {
  return scope === "all" ? "Delete all repeats" : "Delete this task";
}
