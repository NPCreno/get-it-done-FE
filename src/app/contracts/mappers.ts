import type {
  CreateProjectRequest,
  CreateSubTaskRequest,
  CreateTaskRequest,
  CreateUserRequest,
  UpdateProjectRequest,
  UpdateTaskRequest,
  UpdateUserRequest,
} from "./requests";
import {
  NEW_TASK_STATUSES,
  TASK_PRIORITIES,
  TASK_STATUSES,
  WEEKDAYS,
  narrow,
} from "./enums";
import { formatRule } from "@/lib/repeatRule";
import type { RepeatPlan } from "@/lib/repeatDraft";
import type {
  ProfileFormValues,
  ProjectFormValues,
  SubTaskFormValues,
  TaskFormValues,
} from "./forms";

/**
 * Mappers return DRAFTS (every field optional): a form can be incomplete, and
 * the request schema, applied by `apiClient`, decides whether it is sendable.
 * None of them include `user_id`.
 */
export type CreateTaskDraft = Partial<CreateTaskRequest>;
export type UpdateTaskDraft = UpdateTaskRequest;
export type CreateProjectDraft = Partial<CreateProjectRequest>;
export type UpdateProjectDraft = UpdateProjectRequest;
export type CreateSubTaskDraft = Partial<CreateSubTaskRequest>;
export type CreateUserDraft = Partial<CreateUserRequest>;

type DateInput = string | Date | null | undefined;

const DATE_ONLY = /^(\d{4})-(\d{2})-(\d{2})$/;

/**
 * BUG-09b: a day picked without a time ("2026-11-30", a native date input) as LOCAL midnight of that day.
 * `new Date("2026-11-30")` would read it as UTC midnight, which is the day before west of UTC; the BE reads
 * recurring `start_date`/`end_date` by the owner's local calendar day. Null when not `YYYY-MM-DD` or not a
 * real calendar day (no Feb 31 rolling into March).
 */
export function localMidnight(value: string): Date | null {
  const m = DATE_ONLY.exec(value);
  if (!m) return null;
  const [year, month, day] = [Number(m[1]), Number(m[2]), Number(m[3])];
  const d = new Date(2000, month - 1, day);
  d.setFullYear(year, month - 1, day); // setFullYear keeps years 0–99 as written
  return d.getFullYear() === year && d.getMonth() === month - 1 && d.getDate() === day ? d : null;
}

/**
 * ISO string, or undefined for empty/invalid input. A date-only string is local midnight (BUG-09b);
 * `datetime-local` strings ("2026-11-30T14:00") already parse as local, and full ISO strings and Date
 * objects pass through unchanged.
 */
export function toIso(value: DateInput): string | undefined {
  if (value === null || value === undefined || value === "") return undefined;
  if (typeof value === "string" && DATE_ONLY.test(value)) return localMidnight(value)?.toISOString();
  const d = value instanceof Date ? value : new Date(value);
  return Number.isNaN(d.getTime()) ? undefined : d.toISOString();
}

/** '' (cleared field) becomes null so an update can actually clear a value. */
const emptyToNull = (v: string | null | undefined): string | null => (v === undefined || v === null || v === "" ? null : v);
const emptyToUndefined = (v: string | null | undefined): string | undefined => (v === undefined || v === null || v === "" ? undefined : v);

/**
 * The rule in the words of a backend from before FEAT-25, which ignores `repeat`; nothing for a rule it doesn't
 * know, so it refuses the task instead of repeating it wrongly.
 */
function oldRepeatFields({ rule, start }: RepeatPlan): Pick<CreateTaskDraft, "repeat_every" | "repeat_days" | "start_date" | "end_date"> {
  if (!rule || rule.interval !== 1 || rule.end.kind === "count") return {};
  const dates = { start_date: toIso(start), end_date: rule.end.kind === "until" ? toIso(rule.end.date) : undefined };
  if (rule.freq === "day") return { repeat_every: "Day", ...dates };
  if (rule.freq === "week")
    // `WEEKDAYS` starts on Monday, the rule's 0 is Sunday.
    return { repeat_every: "Week", repeat_days: WEEKDAYS.filter((_, i) => rule.weekdays.includes((i + 1) % 7)), ...dates };
  if (rule.freq === "month" && rule.on === "day" && rule.day === Number(start.slice(8))) return { repeat_every: "Month", ...dates };
  return {};
}

/** `repeat` is the plan the form showed (`planRepeat`); without a rule the task is a one-off. */
export function toCreateTaskRequest(
  v: Omit<TaskFormValues, "repeat">,
  opts: { projectId?: string; repeat?: RepeatPlan } = {}
): CreateTaskDraft {
  const plan = opts.repeat?.rule ? opts.repeat : null;
  const recurring = plan !== null;
  return {
    project_id: emptyToUndefined(opts.projectId ?? v.project_id),
    title: v.title,
    description: emptyToUndefined(v.description),
    priority: narrow(TASK_PRIORITIES, v.priority),
    status: narrow(NEW_TASK_STATUSES, v.status) ?? "Pending",
    isRecurring: recurring,
    ...(plan ? { repeat: { rrule: formatRule(plan.rule!), start: plan.start }, ...oldRepeatFields(plan) } : {}),
    due_date: recurring ? undefined : toIso(v.due_date),
    ...(!recurring && v.due_date && v.start_date ? { start_date: toIso(v.start_date) } : {}),
    // FEAT-09: only a non-recurring task in a project can start assigned.
    assignee_id: recurring ? undefined : emptyToUndefined(v.assignee_id),
    ...(v.tags?.length ? { tags: v.tags } : {}),
  };
}

/** Without the description: that one saves on its own (FEAT-30). */
export function toUpdateTaskRequest(v: Pick<TaskFormValues, "title" | "priority" | "status" | "due_date" | "start_date">): UpdateTaskDraft {
  return {
    title: v.title,
    priority: narrow(TASK_PRIORITIES, v.priority),
    status: narrow(TASK_STATUSES, v.status),
    due_date: toIso(v.due_date) ?? null,
    // Left out where the form has none, so an older backend isn't sent a field it doesn't know.
    ...(v.start_date !== undefined ? { start_date: v.due_date ? (toIso(v.start_date) ?? null) : null } : {}),
  };
}

export function toCreateProjectRequest(v: ProjectFormValues): CreateProjectDraft {
  return {
    title: v.title,
    description: emptyToUndefined(v.description),
    color: v.color,
    colorLabel: v.colorLabel,
    due_date: toIso(v.due_date),
  };
}

export function toUpdateProjectRequest(v: ProjectFormValues): UpdateProjectDraft {
  return {
    title: v.title,
    description: emptyToNull(v.description),
    color: emptyToUndefined(v.color),
    colorLabel: emptyToUndefined(v.colorLabel),
    due_date: toIso(v.due_date) ?? null,
  };
}

export function toCreateSubTaskRequest(v: SubTaskFormValues): CreateSubTaskDraft {
  return {
    task_id: v.task_id,
    title: v.title,
    status: narrow(NEW_TASK_STATUSES, v.status) ?? "Pending",
    due_date: toIso(v.due_date),
  };
}

export function toSignupRequest(
  v: { fullname: string; username: string; email: string; password: string },
  tags: { ref?: string; campaign?: string } = {}
): CreateUserDraft {
  return {
    fullname: v.fullname,
    username: v.username,
    email: v.email,
    password: v.password,
    ...(tags.ref ? { ref: tags.ref } : {}),
    ...(tags.campaign ? { campaign: tags.campaign } : {}),
  };
}

/**
 * Names are sent only when they changed (the backend rate-limits name and
 * password changes to once per six months); an empty password means unchanged.
 */
export function toProfileUpdateRequest(
  v: ProfileFormValues,
  original: { fullname: string; username: string }
): UpdateUserRequest {
  // R4: only what changed of the name and username. The password has its own route, the switches save on their
  // own (`enableNotifications` is no longer sent), and so do the appearance and the timer style.
  const out: UpdateUserRequest = {};
  const fullname = v.fullname.trim();
  const username = v.username.trim();
  if (fullname && fullname !== original.fullname) out.fullname = fullname;
  if (username && username !== original.username) out.username = username;
  return out;
}
