import type { ITask } from "@/app/interface/ITask";
import type { RepeatInfo } from "@/app/contracts/responses";
import { waitsFor, titleOfLinked } from "@/lib/links";
import { isCalendarDate, parseRule, repeatDates, type RepeatRule } from "@/lib/repeatRule";

/**
 * FEAT-33: the project timeline's rules. Pure. A day is a whole number (days since 1970 of a local calendar date), so
 * moving, comparing and drawing are plain sums and a clock change never makes a day 23 hours long.
 */

export type Day = number;
const DAY_MS = 86_400_000;
const DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"] as const;
const DAYS_LONG = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"] as const;
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"] as const;
export const MONTHS_LONG = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"] as const;

/** The day a time falls on here. */
export function dayOf(at: string | Date): Day {
  const d = new Date(at);
  return Math.round(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / DAY_MS);
}
/** Its local midnight. */
export function dateOf(day: Day): Date {
  const u = new Date(day * DAY_MS);
  return new Date(u.getUTCFullYear(), u.getUTCMonth(), u.getUTCDate());
}
/** A calendar date, "2026-01-04", as a day and back. */
export const dayOfKey = (key: string): Day => Math.round(Date.parse(`${key}T00:00:00Z`) / DAY_MS);
export const keyOf = (day: Day): string => new Date(day * DAY_MS).toISOString().slice(0, 10);
/** 0 = Monday. */
export const weekdayOf = (day: Day): number => (((day + 3) % 7) + 7) % 7;
export const mondayOf = (day: Day): Day => day - weekdayOf(day);
/** 1 to 31. */
export const dayNumber = (day: Day): number => new Date(day * DAY_MS).getUTCDate();
export const monthOf = (day: Day): number => new Date(day * DAY_MS).getUTCMonth();
export const yearOf = (day: Day): number => new Date(day * DAY_MS).getUTCFullYear();
export const firstOfMonth = (day: Day): Day => day - dayNumber(day) + 1;

/** What is saved for a first day: its local midnight. */
export const startOn = (day: Day): string => dateOf(day).toISOString();
/** What is saved for a due day: the time the task had, else the end of the day. */
export function dueAt(day: Day, old?: string | null): string {
  const was = old ? new Date(old) : null;
  const d = dateOf(day);
  const [h, m] = was && !Number.isNaN(was.getTime()) ? [was.getHours(), was.getMinutes()] : [23, 59];
  return new Date(d.getFullYear(), d.getMonth(), d.getDate(), h, m).toISOString();
}

// ------------------------------------------------------------------- words

/** "Jan 4" */
export const monthDay = (d: Day): string => `${MONTHS[monthOf(d)]} ${dayNumber(d)}`;
/** "Mon Jan 4" */
export const dayLabel = (d: Day): string => `${DAYS[weekdayOf(d)]} ${monthDay(d)}`;
/** "Mon 4" */
export const shortDay = (d: Day): string => `${DAYS[weekdayOf(d)]} ${dayNumber(d)}`;
/** "Monday Jan 4" */
export const longDay = (d: Day): string => `${DAYS_LONG[weekdayOf(d)]} ${monthDay(d)}`;
export const weekdayShort = (d: Day): string => DAYS[weekdayOf(d)];
export const daysText = (n: number): string => `${n} ${n === 1 ? "day" : "days"}`;
/** "Tue 5 – Sat 9", with the months once they differ. */
export const spanText = ({ from, to }: Span, dash = "–"): string =>
  from === to ? dayLabel(to) : monthOf(from) === monthOf(to) ? `${shortDay(from)} ${dash} ${shortDay(to)}` : `${dayLabel(from)} ${dash} ${dayLabel(to)}`;

// -------------------------------------------------------------------- bars

/** The days a task takes; one day is a point. */
export interface Span {
  from: Day;
  to: Day;
}
type Dated = Pick<ITask, "due_date" | "start_date">;

/** Null without a due date. */
export function spanOf(t: Dated): Span | null {
  if (!t.due_date || Number.isNaN(Date.parse(t.due_date))) return null;
  const to = dayOf(t.due_date);
  return { from: t.start_date ? Math.min(dayOf(t.start_date), to) : to, to };
}
/** What is saved for a span: one day has no start. */
export const datesOf = ({ from, to }: Span, old?: string | null) => ({ start_date: from < to ? startOn(from) : null, due_date: dueAt(to, old) });
export const sameSpan = (a: Span | null, b: Span | null) => a?.from === b?.from && a?.to === b?.to;
export const lengthOf = (s: Span) => s.to - s.from + 1;
export const shifted = (s: Span, by: number): Span => ({ from: s.from + by, to: s.to + by });

export type Grip = "move" | "start" | "due";
/** A span after its middle or one end is pulled `by` days. An end stops at the other one. */
export function pulled(s: Span, grip: Grip, by: number): Span {
  if (grip === "start") return { from: Math.min(s.from + by, s.to), to: s.to };
  if (grip === "due") return { from: s.from, to: Math.max(s.to + by, s.from) };
  return shifted(s, by);
}

/** The dark tip over a bar on the move. */
export function tipText(s: Span, grip: Grip): string {
  if (grip === "start") return s.from === s.to ? `Due ${shortDay(s.to)}, no start` : `Starts ${shortDay(s.from)} · ${daysText(lengthOf(s))}`;
  if (grip === "due") return `Due ${shortDay(s.to)}${s.from === s.to ? "" : ` · ${daysText(lengthOf(s))}`}`;
  return spanText(s, "→");
}

const open = (t: Pick<ITask, "status">) => t.status !== "Complete";
/** Whole days late; 0 when it isn't. */
export const lateBy = (t: Pick<ITask, "status"> & Dated, today: Day): number => {
  const s = spanOf(t);
  return s && open(t) ? Math.max(0, today - s.to) : 0;
};
export const lateText = (n: number) => `Overdue · ${daysText(n)}`;

/** A bar as a screen reader hears it. */
export function barName(t: Pick<ITask, "title" | "status" | "repeat"> & Dated, s: Span, today: Day, readOnly = false): string {
  const dates = s.from === s.to ? [`due ${dayLabel(s.to)}`, "no start"] : [`starts ${dayLabel(s.from)}`, `due ${dayLabel(s.to)}`];
  const late = open(t) && s.to < today;
  return [t.title, open(t) ? "To do" : "Done", ...dates, ...(t.repeat ? ["repeats"] : []), ...(late ? ["overdue"] : []), ...(readOnly ? ["read only"] : [])].join(", ");
}
/** Said after a change. */
export const spokenSpan = (title: string, s: Span | null): string =>
  !s ? `${title}, no date.` : s.from === s.to ? `${title}, due ${longDay(s.to)}.` : `${title}, starts ${longDay(s.from)}, due ${longDay(s.to)}.`;

/** The unfinished task with the latest due day that this one starts before. */
export function startsTooEarly(t: Pick<ITask, "status" | "links">, s: Span | null, dueOfTask: (id: string) => Day | null): { title: string; due: Day } | null {
  if (!s || !open(t)) return null;
  let worst: { title: string; due: Day } | null = null;
  for (const l of waitsFor(t.links)) {
    const due = (l.task_id ? dueOfTask(l.task_id) : null) ?? (l.due_date ? dayOf(l.due_date) : null);
    if (due !== null && s.from < due && (!worst || due > worst.due)) worst = { title: titleOfLinked(l), due };
  }
  return worst;
}

// ------------------------------------------------------------------ repeats

/** The days a repeating task comes back on after its next one, up to `last`. */
export function laterDays(r: RepeatInfo, last: Day): Day[] {
  const rule = parseRule(r.rrule);
  if (!rule || !isCalendarDate(r.occurrence_date)) return [];
  const next = dayOfKey(r.occurrence_date);
  if (last <= next) return [];
  // The one shown is the next time a "N times" rule counts.
  const used = r.progress ? r.progress.done - (r.done_today ? 1 : 0) : 0;
  return repeatDates(rule, r.occurrence_date, { to: keyOf(last), used }).map(dayOfKey).filter((d) => d > next);
}

/** The same rule `by` days on from its next date, or null when that is no longer one rule ("the last Friday"). */
export function shiftedRule(rule: RepeatRule, next: Day, by: number): RepeatRule | null {
  const to = next + by;
  switch (rule.freq) {
    case "day":
      return rule;
    case "week":
      return { ...rule, weekdays: rule.weekdays.map((d) => (((d + by) % 7) + 7) % 7) };
    case "month":
      return rule.on === "day" && dayNumber(next) === rule.day ? { ...rule, day: dayNumber(to) } : null;
    case "year":
      return { ...rule, month: monthOf(to) + 1, day: dayNumber(to) };
  }
}

// --------------------------------------------------------------------- view

export const ZOOMS = ["days", "weeks", "months"] as const;
export type Zoom = (typeof ZOOMS)[number];
export const ZOOM_LABELS: Record<Zoom, string> = { days: "Days", weeks: "Weeks", months: "Months" };
export const GROUPS = ["none", "status", "priority", "assignee"] as const;
export type Group = (typeof GROUPS)[number];
export const GROUP_LABELS: Record<Group, string> = { none: "None", status: "Status", priority: "Priority", assignee: "Assignee" };

/** Days across the screen, and the least room a day needs. */
const ACROSS: Record<Zoom, { wide: number; phone: number; min: number }> = {
  days: { wide: 8, phone: 7, min: 90 },
  weeks: { wide: 21, phone: 7, min: 32 },
  months: { wide: 91, phone: 31, min: 8 },
};
export const columnWidth = (zoom: Zoom, width: number, phone: boolean): number =>
  Math.max(phone && zoom !== "days" ? 8 : ACROSS[zoom].min, width / ACROSS[zoom][phone ? "phone" : "wide"]);
/** In Months a task under three days is too thin for a bar. */
export const isPoint = (s: Span, zoom: Zoom): boolean => s.from === s.to || (zoom === "months" && lengthOf(s) < 3);

/** Where the view opens, and where Today goes: this week, or this month. */
export const homeDay = (zoom: Zoom, today: Day): Day => (zoom === "months" ? firstOfMonth(today) : mondayOf(today));

const MAX_BACK = 730;
const MAX_AHEAD = 1100;
/** The days there are to scroll through: every task, and room to drag past them. Whole weeks. */
export function rangeOf(spans: Iterable<Span>, today: Day): Span {
  let [from, to] = [homeDay("months", today) - 28, today + 120];
  for (const s of spans) {
    from = Math.min(from, s.from - 28);
    to = Math.max(to, s.to + 91);
  }
  return { from: mondayOf(Math.max(from, today - MAX_BACK)), to: mondayOf(Math.min(to, today + MAX_AHEAD)) + 6 };
}

export interface TimelineView {
  zoom: Zoom;
  group: Group;
  hideDone: boolean;
}
export const DEFAULT_VIEW: TimelineView = { zoom: "weeks", group: "none", hideDone: true };
const VIEW_KEY = "gid:timeline";
export function readTimelineView(): TimelineView {
  try {
    const v = JSON.parse(window.localStorage.getItem(VIEW_KEY) ?? "{}") as Partial<TimelineView>;
    return {
      zoom: ZOOMS.find((z) => z === v.zoom) ?? DEFAULT_VIEW.zoom,
      group: GROUPS.find((g) => g === v.group) ?? DEFAULT_VIEW.group,
      hideDone: v.hideDone !== false,
    };
  } catch {
    return DEFAULT_VIEW;
  }
}
export function writeTimelineView(v: TimelineView): void {
  try {
    window.localStorage.setItem(VIEW_KEY, JSON.stringify(v));
  } catch {
    /* private mode: kept for this visit */
  }
}

// --------------------------------------------------------------------- rows

export type Row =
  | { kind: "group"; key: string; label: string; count: number; folded: boolean; top: number; height: number }
  | { kind: "task"; key: string; task: ITask; span: Span; top: number; height: number };
export const GROUP_H = 36;

/** Hidden by "Hide done": finished, and due before today. */
export const isOldDone = (t: Pick<ITask, "status"> & Dated, today: Day): boolean => !open(t) && (spanOf(t)?.to ?? today) < today;

const groupKey = (t: ITask, g: Group, today: Day): { key: string; label: string; rank: number } => {
  if (g === "priority") return { key: t.priority, label: t.priority, rank: ["High", "Medium", "Low"].indexOf(t.priority) };
  if (g === "assignee") return t.assignee_id ? { key: t.assignee_id, label: t.assignee_username ?? "Someone", rank: 0 } : { key: "", label: "Unassigned", rank: 1 };
  return !open(t) ? { key: "done", label: "Done", rank: 2 } : lateBy(t, today) ? { key: "late", label: "Overdue", rank: 0 } : { key: "todo", label: "To do", rank: 1 };
};

/** By first day, then due day. Done ones are where their days are. */
export const byDate = (a: ITask, b: ITask): number => {
  const [x, y] = [spanOf(a), spanOf(b)];
  return (x?.from ?? 0) - (y?.from ?? 0) || (x?.to ?? 0) - (y?.to ?? 0) || a.title.localeCompare(b.title);
};

/** The rows from the top, each with its place. `tasks` come in the order to show. */
export function rowsOf(tasks: readonly ITask[], opts: { group: Group; folded: ReadonlySet<string>; today: Day; rowHeight: number }): Row[] {
  const out: Row[] = [];
  let top = 0;
  const add = (r: Omit<Extract<Row, { kind: "group" }>, "top" | "height"> | Omit<Extract<Row, { kind: "task" }>, "top" | "height">, height: number) => {
    out.push({ ...r, top, height } as Row);
    top += height;
  };
  const addTasks = (list: readonly ITask[]) => {
    for (const task of list) {
      const span = spanOf(task);
      if (span) add({ kind: "task", key: task.task_id, task, span }, opts.rowHeight);
    }
  };
  if (opts.group === "none") {
    addTasks(tasks);
    return out;
  }
  const groups = new Map<string, { label: string; rank: number; tasks: ITask[] }>();
  for (const t of tasks) {
    if (!spanOf(t)) continue;
    const { key, label, rank } = groupKey(t, opts.group, opts.today);
    const g = groups.get(key) ?? { label, rank, tasks: [] };
    g.tasks.push(t);
    groups.set(key, g);
  }
  for (const [key, g] of [...groups].sort(([, a], [, b]) => a.rank - b.rank || a.label.localeCompare(b.label))) {
    const folded = opts.folded.has(key);
    add({ kind: "group", key, label: g.label, count: g.tasks.length, folded }, GROUP_H);
    if (!folded) addTasks(g.tasks);
  }
  return out;
}

/** Where a title goes: in the bar, after it, or before it when the edge of the screen is too near. */
export function titleSide(bar: { left: number; width: number }, text: number, view: { left: number; right: number }, inside: number): "in" | "after" | "before" {
  if (bar.width >= text + inside) return "in";
  const after = bar.left + bar.width + text + 12 <= view.right;
  return after || bar.left - text - 12 < view.left ? "after" : "before";
}
