import type { ITask } from "@/app/interface/ITask";
import { isOverdue } from "@/lib/boards";

/** The day a row shows: a repeating task ticked today shows its next one. */
export function rowDue(t: ITask): string | null {
  const next = t.status === "Complete" ? t.repeat?.next_date : null;
  if (!next) return t.due_date;
  const [y, m, d] = next.split("-").map(Number);
  return new Date(y, m - 1, d, 23, 59).toISOString();
}

export const forDue = (t: ITask) => ({ status: t.repeat && t.status === "Complete" ? ("Pending" as const) : t.status, due_date: rowDue(t) });
export const isLate = (t: ITask, now: Date): boolean => isOverdue(forDue(t), now);
