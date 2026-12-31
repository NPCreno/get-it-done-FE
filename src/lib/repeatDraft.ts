import {
  formatRule,
  longestMonth,
  parseRule,
  repeatDates,
  weekdayOfDate,
  type RepeatEnd,
  type RepeatOn,
  type RepeatRule,
} from "./repeatRule";
import { repeatDayLabel } from "./repeatText";

/**
 * FEAT-25: what the Repeat part of the task form holds, and how it becomes a rule. The presets follow the due date
 * ("Weekly" is the due date's weekday); Custom keeps its own fields. Dates are local `YYYY-MM-DD`.
 */

export const REPEAT_CHOICES = [
  { value: "never", label: "Never" },
  { value: "daily", label: "Daily" },
  { value: "weekdays", label: "Weekdays" },
  { value: "weekly", label: "Weekly" },
  { value: "monthly", label: "Monthly" },
  { value: "custom", label: "Custom…" },
] as const;
export type RepeatChoice = (typeof REPEAT_CHOICES)[number]["value"];

export interface RepeatDraft {
  choice: RepeatChoice;
  // The rest is read only for "custom".
  interval: number;
  unit: RepeatOn["freq"];
  weekdays: number[];
  monthOn: "day" | "nth" | "last";
  monthDay: number;
  nth: number;
  nthWeekday: number;
  month: number;
  yearDay: number;
  ends: RepeatEnd["kind"];
  until: string | null;
  count: number;
}

/** Custom's fields as `start` suggests them: its weekday, its day of the month, its date. */
export function newDraft(choice: RepeatChoice, start: string): RepeatDraft {
  const [, month, day] = start.split("-").map(Number);
  const weekday = weekdayOfDate(start);
  return {
    choice,
    interval: 1,
    unit: "week",
    weekdays: [weekday],
    monthOn: "day",
    monthDay: day,
    nth: day > 28 ? -1 : Math.ceil(day / 7),
    nthWeekday: weekday,
    month,
    yearDay: day,
    ends: "never",
    until: null,
    count: 6,
  };
}

const WORK_WEEK = [1, 2, 3, 4, 5];

/** The rule the form describes; null for "Never". An incomplete Custom gives a rule `repeatProblem` refuses. */
export function draftRule(d: RepeatDraft, start: string): RepeatRule | null {
  const always = { interval: 1, end: { kind: "never" } } as const;
  switch (d.choice) {
    case "never":
      return null;
    case "daily":
      return { freq: "day", ...always };
    case "weekdays":
      return { freq: "week", weekdays: WORK_WEEK, ...always };
    case "weekly":
      return { freq: "week", weekdays: [weekdayOfDate(start)], ...always };
    case "monthly":
      return { freq: "month", on: "day", day: Number(start.slice(8, 10)), ...always };
    case "custom":
      return { ...customOn(d), interval: d.interval, end: customEnd(d) };
  }
}

function customOn(d: RepeatDraft): RepeatOn {
  if (d.unit === "day") return { freq: "day" };
  if (d.unit === "week") return { freq: "week", weekdays: d.weekdays };
  if (d.unit === "year") return { freq: "year", month: d.month, day: Math.min(d.yearDay, longestMonth(d.month)) };
  if (d.monthOn === "last") return { freq: "month", on: "last" };
  if (d.monthOn === "nth") return { freq: "month", on: "nth", nth: d.nth, weekday: d.nthWeekday };
  return { freq: "month", on: "day", day: d.monthDay };
}

function customEnd(d: RepeatDraft): RepeatEnd {
  if (d.ends === "until") return { kind: "until", date: d.until ?? "" };
  if (d.ends === "count") return { kind: "count", count: d.count };
  return { kind: "never" };
}

/** Custom's fields filled in from a rule. */
function customDraft(r: RepeatRule, start: string): RepeatDraft {
  const d: RepeatDraft = { ...newDraft("custom", start), interval: r.interval, unit: r.freq, ends: r.end.kind };
  if (r.end.kind === "until") d.until = r.end.date;
  if (r.end.kind === "count") d.count = r.end.count;
  if (r.freq === "week") d.weekdays = r.weekdays;
  if (r.freq === "year") Object.assign(d, { month: r.month, yearDay: r.day });
  if (r.freq === "month") {
    d.monthOn = r.on;
    if (r.on === "day") d.monthDay = r.day;
    if (r.on === "nth") Object.assign(d, { nth: r.nth, nthWeekday: r.weekday });
  }
  return d;
}

/** The form for a saved rule: the preset that says the same on this start, else Custom. */
export function draftOf(rrule: string | null, start: string): RepeatDraft {
  const rule = parseRule(rrule);
  if (!rule) return newDraft("never", start);
  const custom = customDraft(rule, start);
  for (const choice of ["daily", "weekdays", "weekly", "monthly"] as const) {
    const preset = { ...custom, choice };
    if (formatRule(draftRule(preset, start)!) === rrule) return preset;
  }
  return custom;
}

/**
 * Picking a chip. Opening Custom starts from the preset that was picked ("Change day" does the same), else from the
 * due date.
 */
export function chooseRepeat(d: RepeatDraft, choice: RepeatChoice, start: string): RepeatDraft {
  if (choice !== "custom" || d.choice === "custom") return { ...d, choice };
  const rule = draftRule(d, start);
  return rule ? customDraft(rule, start) : newDraft("custom", start);
}

/** The server's answer for a task being edited (`GET /tasks/:id/repeat`), as far as the form needs it. */
export interface RepeatContext {
  /** The rule as saved; null for a one-off task. */
  rrule: string | null;
  /** The earliest day a changed schedule can start. */
  minStart: string;
  /** Copies done so far, and those that count towards "after N times". */
  done: number;
  counted: number;
}

export type RepeatProblem = { field: "repeat_days" | "repeat_end"; message: string };

export interface RepeatPlan {
  rule: RepeatRule | null;
  /** The day the schedule is counted from. */
  start: string;
  /** Its first date; undefined when there is none. */
  first: string | undefined;
  /** Times of an "after N times" rule already used. */
  used: number;
  problem: RepeatProblem | null;
  /** "After N times" is already reached: saving finishes the task. */
  finishes: boolean;
}

/**
 * Everything the form shows and sends, from the draft and the due day. `today` is the start without a due date, and
 * the earliest one; editing, the server's `minStart` is.
 */
export function planRepeat(d: RepeatDraft, due: string | null, today: string, saved: RepeatContext | null = null): RepeatPlan {
  const min = saved?.minStart ?? today;
  const rule = draftRule(d, due ?? min);
  const start = due && due > min ? due : min;
  const counts = rule?.end.kind === "count" && parseRule(saved?.rrule)?.end.kind === "count";
  const used = counts ? saved!.counted : 0;
  const plan: RepeatPlan = { rule, start, first: undefined, used, problem: null, finishes: false };
  if (!rule) return plan;
  if (rule.freq === "week" && rule.weekdays.length === 0)
    return { ...plan, problem: { field: "repeat_days", message: "Pick at least one day." } };
  const [first] = repeatDates({ ...rule, end: { kind: "never" } }, start, { limit: 1 });
  if (rule.end.kind === "until") {
    if (!rule.end.date) return { ...plan, problem: { field: "repeat_end", message: "Pick an end date." } };
    if (rule.end.date < first)
      return {
        ...plan,
        problem: { field: "repeat_end", message: `End date is before the first repeat (${repeatDayLabel(first)}).` },
      };
  }
  const finishes = rule.end.kind === "count" && rule.end.count <= used;
  return { ...plan, first: finishes ? undefined : first, finishes };
}

/** What `PATCH /tasks/:id/repeat` is sent; null when the schedule is as saved. */
export function repeatChange(
  plan: RepeatPlan,
  saved: RepeatContext,
  dueMoved: boolean
): { rrule: string | null; start?: string } | null {
  if (!plan.rule) return saved.rrule === null ? null : { rrule: null };
  const rrule = formatRule(plan.rule);
  return rrule === saved.rrule && !dueMoved ? null : { rrule, start: plan.start };
}
