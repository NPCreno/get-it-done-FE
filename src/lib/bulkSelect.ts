import type { ITask } from "@/app/interface/ITask";
import { isLate, rowDue } from "@/lib/rowDue";
import { dayOffset } from "@/lib/whenLabel";

/** FEAT-28: what every list needs to select tasks. The rules of the actions are in `bulk.ts`, which loads with the bar. */

export const BULK_ACTIONS = ["done", "due", "priority", "tags", "star", "move", "assign", "order", "delete"] as const;
export type BulkAction = (typeof BULK_ACTIONS)[number];

export const BULK_COPY = {
  select: "Select",
  exit: "Exit select mode",
  clearAll: "Clear all",
  tapRows: "Tap rows to select",
  more: "More",
  selectFirst: "Select tasks first",
  startLive: (n: number) => `Select mode. ${n} selected. Press Space to select tasks.`,
  offLive: "Select mode off.",
  undoneLive: "Undone.",
  notSaved: "Not saved",
  cantDelete: "You can’t delete this",
  tryAgain: "Try again",
  undo: "Undo",
  nothing: "Nothing to change",
  noProject: "No project",
  moveNote: "If a project is shared, its members will see these tasks.",
  deleteOthers: "Only the person who made a task, or the project’s owner, can delete it.",
  doneCard: "Nice clear-out.",
} as const;

export const ACTION_LABELS: Record<BulkAction, string> = {
  done: "Done",
  due: "Due date",
  priority: "Priority",
  tags: "Tags",
  star: "Star",
  move: "Move",
  assign: "Assign",
  order: "Order",
  delete: "Delete",
};
/** The key of an action while tasks are being selected. */
export const ACTION_KEYS: Partial<Record<string, BulkAction>> = { e: "done", d: "due", p: "priority", t: "tags" };

export const selectAllText = (n: number) => `Select all ${n}`;
export const unselectAllText = (n: number) => `Unselect all ${n}`;
export const toolbarLabel = (n: number) => `Actions for ${n} selected ${n === 1 ? "task" : "tasks"}`;

export const selectedText = (n: number) => `${n} selected`;

// ------------------------------------------------------------------- selecting

/** `ids` from the anchor to `to`, both ends included, in the order they are drawn. */
export function rangeOf(order: readonly string[], anchor: string | null, to: string): string[] {
  const b = order.indexOf(to);
  const a = anchor === null ? b : order.indexOf(anchor);
  if (b < 0) return [];
  if (a < 0) return [to];
  return order.slice(Math.min(a, b), Math.max(a, b) + 1);
}

export interface DueSection {
  key: string;
  label: string;
  rows: ITask[];
}

/** Today's list while selecting: Overdue, Today, Tomorrow, Later, No date; an empty one isn't drawn. */
export function dueSections(rows: readonly ITask[], now: Date): DueSection[] {
  const keyOf = (t: ITask) => {
    const due = rowDue(t);
    if (!due) return "none";
    if (isLate(t, now)) return "overdue";
    const off = dayOffset(due, now);
    return off <= 0 ? "today" : off === 1 ? "tomorrow" : "later";
  };
  const labels = { overdue: "Overdue", today: "Today", tomorrow: "Tomorrow", later: "Later", none: "No date" } as const;
  return Object.entries(labels)
    .map(([key, label]) => ({ key, label, rows: rows.filter((t) => keyOf(t) === key) }))
    .filter((g) => g.rows.length > 0);
}
