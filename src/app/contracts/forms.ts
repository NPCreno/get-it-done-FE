/**
 * Form value types. Forms hold what inputs hold (strings), so enums are plain
 * strings here and dates are ISO strings or null. Mappers (mappers.ts) turn
 * these into transport requests; they never contain `user_id` because the
 * backend takes the owner from the token.
 */
import type { RepeatDraft } from "@/lib/repeatDraft";

export type IsoDate = string;

export interface TaskFormValues {
  project_id: string;
  project_title: string;
  project_color: string;
  project: string;
  title: string;
  description: string;
  priority: string;
  status: string;
  due_date: IsoDate | null;
  /** FEAT-33: its first day, shown in the Due field. Never on a repeating task. */
  start_date?: IsoDate | null;
  /** FEAT-25: how it repeats. A repeating task starts on the due date's day (today without one). */
  repeat: RepeatDraft;
  task_id?: string;
  /** FEAT-09: "" = unassigned. Only used with a project, never for a recurring task. */
  assignee_id?: string;
  /** FEAT-26: my tags on it, by name. */
  tags?: string[];
}

export interface ProjectFormValues {
  title: string;
  description: string;
  color: string;
  colorLabel: string;
  due_date: IsoDate | null;
}

export interface SubTaskFormValues {
  title: string;
  task_id: string;
  due_date: IsoDate | null;
  status: string;
}

/** R4 Settings → Account: only the name and username (the password has its own dialog). */
export interface ProfileFormValues {
  fullname: string;
  username: string;
}
