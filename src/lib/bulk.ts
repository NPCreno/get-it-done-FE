import { TAGS_PER_TASK, type TaskPriority } from "@/app/contracts/enums";
import type { Tag } from "@/app/contracts/responses";
import type { ITask } from "@/app/interface/ITask";
import { canDeleteTask } from "@/app/components/tasks/assignee";
import { PRIORITY_ORDER } from "@/lib/boards";
import { moveToTomorrow } from "@/lib/moveToTomorrow";
import { dayLabel } from "@/lib/repeating";
import { dayText, dueOn, isLate, rowDue } from "@/lib/tableView";
import { sameTags, tagKey, tagsOfRow, tasksText } from "@/lib/tags";
import { browserTimeZone, dayOffset } from "@/lib/whenLabel";

/**
 * FEAT-28 bulk actions (direction B, "Detailed"): the pure rules. What each action may change, which tasks it leaves
 * alone and why, and every sentence it says. Nothing here touches the network.
 */

export const BULK_ACTIONS = ["done", "due", "priority", "tags", "star", "move", "assign", "delete"] as const;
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
  delete: "Delete",
};
/** The key of an action while tasks are being selected. */
export const ACTION_KEYS: Partial<Record<string, BulkAction>> = { e: "done", d: "due", p: "priority", t: "tags" };

export const selectAllText = (n: number) => `Select all ${n}`;
export const unselectAllText = (n: number) => `Unselect all ${n}`;
export const toolbarLabel = (n: number) => `Actions for ${n} selected ${n === 1 ? "task" : "tasks"}`;

/** The tasks an action changes, and the ones it leaves alone. */
export interface Plan {
  todo: ITask[];
  left: ITask[];
  /** Why the others stay as they are; null when there are none. */
  why: string | null;
}

function plan(tasks: readonly ITask[], can: (t: ITask) => boolean, why: string): Plan {
  const left = tasks.filter((t) => !can(t));
  return { todo: tasks.filter(can), left, why: left.length ? why : null };
}

// ----------------------------------------------------------------------- done

export function planDone(tasks: readonly ITask[]): Plan {
  const p = plan(tasks, (t) => t.status !== "Complete" && (!t.repeat || t.repeat.due_today), "");
  return { ...p, why: p.left.length ? `${p.left.length} skipped: done already, or not due today.` : null };
}
export const doneText = (n: number) => `${tasksText(n)} done`;

// ------------------------------------------------------------------------ due

export type DueKey = "tomorrow" | "today" | "monday" | "shift" | "none";
export interface BulkDue {
  key: DueKey;
  label: string;
  hint?: string;
  /** What a task's due date becomes. */
  due: (t: ITask) => string | null;
  /** The toast once it is done. */
  said: (n: number) => string;
}

/** A series row's date comes from its repeat; a single copy of it can move. */
export function planDue(tasks: readonly ITask[]): Plan {
  const p = plan(tasks, (t) => !t.repeat, "");
  const n = p.left.length;
  return { ...p, why: n ? `${n} repeating ${n === 1 ? "task keeps its date: it comes" : "tasks keep their dates: they come"} from the repeat.` : null };
}

/** A copy of a repeating task among them: only that one moves. */
export function copiesNote(tasks: readonly ITask[]): string | null {
  const n = tasks.filter((t) => t.template_id && !t.repeat).length;
  if (!n) return null;
  return n === 1 ? "1 repeating task: only this one moves. The series stays on its schedule." : `${n} repeating tasks: only these ones move. Each series stays on its schedule.`;
}

/** The day every picked task goes to, at the time each one already has. */
export function dueToDay(day: Date, now: Date): Pick<BulkDue, "due" | "said"> {
  const off = dayOffset(day, now);
  const where = off === 0 ? "today" : off === 1 ? "tomorrow" : dayText(day, { now });
  return { due: (t) => dueOn(day, t.due_date), said: (n) => `${tasksText(n)} moved to ${where}` };
}

/** Tomorrow leads when all of them are late; otherwise Today does. */
export function bulkDues(tasks: readonly ITask[], now: Date, tz = browserTimeZone()): BulkDue[] {
  const day = (n: number) => new Date(now.getFullYear(), now.getMonth(), now.getDate() + n);
  const monday = day((8 - now.getDay()) % 7 || 7);
  const tomorrow: BulkDue = { key: "tomorrow", label: `Tomorrow · ${dayText(day(1), { now })}`, hint: "T", ...dueToDay(day(1), now) };
  const today: BulkDue = { key: "today", label: "Today", hint: "D", ...dueToDay(day(0), now) };
  const late = tasks.length > 0 && tasks.every((t) => isLate(t, now));
  return [
    ...(late ? [tomorrow, today] : [today, tomorrow]),
    { key: "monday", label: `Next Monday · ${dayText(monday, { now }, false)}`, hint: "M", ...dueToDay(monday, now) },
    {
      key: "shift",
      label: "Keep each time, shift by +1 day",
      hint: "+",
      due: (t) => (t.due_date ? moveToTomorrow(t.due_date, tz) : null),
      said: (n) => `${tasksText(n)} moved one day later`,
    },
    { key: "none", label: "No date", due: () => null, said: (n) => `Date removed from ${tasksText(n)}` },
  ];
}

// ------------------------------------------------------------------- priority

/** "Now: 3 Medium, 2 High", most first. */
export function priorityNow(tasks: readonly ITask[]): string {
  const counts = PRIORITY_ORDER.map((p) => [p, tasks.filter((t) => t.priority === p).length] as const).filter(([, n]) => n > 0);
  return `Now: ${counts
    .sort((a, b) => b[1] - a[1])
    .map(([p, n]) => `${n} ${p}`)
    .join(", ")}`;
}
export const priorityText = (n: number, p: TaskPriority) => `${tasksText(n)} set to ${p}`;

// ----------------------------------------------------------------------- tags

/** How many of the tasks have each tag, by its key. */
export function tagCountsOf(tasks: readonly ITask[], tags: readonly Tag[]): Map<string, number> {
  const out = new Map<string, number>();
  for (const t of tasks) for (const tag of tagsOfRow(t, tags)) out.set(tagKey(tag.name), (out.get(tagKey(tag.name)) ?? 0) + 1);
  return out;
}

/** What was picked in the panel: tags to put on every task and tags to take off. The rest stay as they are. */
export interface TagChange {
  add: readonly string[];
  remove: readonly string[];
}

export function planTags(tasks: readonly ITask[], change: TagChange, tags: readonly Tag[]): Plan & { namesFor: Map<string, string[]> } {
  const namesFor = new Map<string, string[]>();
  const off = new Set(change.remove.map(tagKey));
  const full: ITask[] = [];
  const todo: ITask[] = [];
  for (const t of tasks) {
    const was = tagsOfRow(t, tags).map((x) => x.name);
    const kept = was.filter((n) => !off.has(tagKey(n)));
    const next = [...kept, ...change.add.filter((a) => !kept.some((n) => tagKey(n) === tagKey(a)))];
    if (sameTags(was, next)) continue;
    if (next.length > TAGS_PER_TASK) {
      full.push(t);
      continue;
    }
    namesFor.set(t.task_id, next);
    todo.push(t);
  }
  return { todo, left: full, why: full.length ? `${full.length} skipped: a task can have ${TAGS_PER_TASK} tags.` : null, namesFor };
}
export const tagsText = (n: number) => `Tags changed on ${tasksText(n)}`;

// ----------------------------------------------------------------------- star

/** All starred: the button takes the stars off. */
export const starTo = (tasks: readonly ITask[]): boolean => !(tasks.length > 0 && tasks.every((t) => t.starred));
export const starText = (n: number, to: boolean) => `${tasksText(n)} ${to ? "starred" : "unstarred"}`;

// ----------------------------------------------------------------------- move

export function planMove(tasks: readonly ITask[], me: string): Plan {
  const p = plan(tasks, (t) => !t.repeat && !t.template_id && (!t.user_id || t.user_id === me), "");
  return { ...p, why: p.left.length ? `${p.left.length} can’t move: repeating, or made by someone else.` : null };
}
export const movedText = (n: number, to: string | null) => (to === null ? `${tasksText(n)} moved out of their project` : `${tasksText(n)} moved to ${to}`).replace(/^(1 task .*)their project$/, "$1its project");

// --------------------------------------------------------------------- assign

export const notShared = (n: number) => `${n} ${n === 1 ? "task isn’t" : "tasks aren’t"} in a shared project`;

/** The one project whose people can be picked, or why nobody can be. `team`: it has members (undefined: not known yet). */
export function assignTarget(tasks: readonly ITask[], team?: boolean): { projectId: string; todo: ITask[]; why: string | null } | { projectId: null; why: string } {
  const loose = tasks.filter((t) => !t.project_id).length;
  if (loose) return { projectId: null, why: `${notShared(loose)}.` };
  const ids = new Set(tasks.map((t) => t.project_id));
  if (ids.size > 1) return { projectId: null, why: `These tasks are in ${ids.size} projects. Select tasks of one shared project.` };
  const todo = tasks.filter((t) => !t.repeat && !t.template_id);
  if (!todo.length) return { projectId: null, why: "A repeating task can’t have an assignee." };
  if (team === false && !todo.some((t) => t.assignee_id)) return { projectId: null, why: `${notShared(tasks.length)}.` };
  const left = tasks.length - todo.length;
  return { projectId: tasks[0].project_id as string, todo, why: left ? `${left} skipped: a repeating task can’t have an assignee.` : null };
}
export const assignedText = (n: number, who: string | null) => (who === null ? `${tasksText(n)} assigned to nobody` : `${tasksText(n)} assigned to ${who}`);

// --------------------------------------------------------------------- delete

export function planDelete(tasks: readonly ITask[]): Plan {
  return plan(tasks, canDeleteTask, BULK_COPY.deleteOthers);
}
/** "Delete", or "Delete 7 of 10" when some can't be. */
export const deleteLabel = (can: number, of: number) => (can > 0 && can < of ? `Delete ${can} of ${of}` : ACTION_LABELS.delete);
export const deleteTitle = (can: number, of: number) => (can < of ? `Move ${can} of ${of} to Trash?` : `Move ${tasksText(can)} to Trash?`);
export const deletedText = (n: number) => `${tasksText(n)} moved to Trash`;

/** What deleting repeating ones means. */
export function deleteRepeatNote(tasks: readonly ITask[], now: Date): string | null {
  const reps = tasks.filter((t) => t.repeat || t.template_id);
  if (!reps.length) return null;
  if (reps.length > 1) return `${reps.length} are repeating: only this one of each is deleted. Each series keeps going.`;
  const [t] = reps;
  const due = rowDue(t);
  const day = t.repeat ? dayLabel(t.repeat.occurrence_date) : due ? dayText(due, { now }) : "this one";
  return `Only ${day} of “${t.title}” is deleted. The series keeps going.`;
}

// -------------------------------------------------------------- several at once

export const partText = (ok: number, of: number) => (ok ? `${ok} of ${of} saved · ${of - ok} couldn’t save` : `Couldn’t save ${tasksText(of)}`);
export const undoFailedText = (n: number) => `${tasksText(n)} couldn’t be put back`;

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
