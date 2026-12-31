import type { BoardFilterSet } from "@/app/contracts/responses";
import type { RepeatInfo } from "@/app/contracts/responses";
import type { TaskStatus } from "@/app/contracts/enums";
import { parseRule } from "@/lib/repeatRule";
import { ordinal, repeatSentence, ruleBadge } from "@/lib/repeatText";
import { clockTime, dayOffset, localParts, shortDate } from "@/lib/whenLabel";

/**
 * BUG-10 direction B ("Own section"): the pure rules of repeating tasks on the project page and on boards. The
 * server sends one row per repeating task (`repeats=series`): its copy for today, else the next one, with a
 * `repeat` block. Nothing here touches the network or the clock; `today` (the user's `YYYY-MM-DD`) comes in.
 */

export interface RepeatRowLike {
  task_id: string;
  title: string;
  status: TaskStatus;
  completedAt?: string | null;
  repeat?: RepeatInfo | null;
}

export type RepeatRow<T extends RepeatRowLike> = T & { repeat: RepeatInfo };

/** How many repeating rows show before "Show N more repeating" (BD-Spec). */
export const REPEAT_PREVIEW = 3;
/** The board's pinned block shows two before "Show N more" (BD-Boards). */
export const BOARD_REPEAT_PREVIEW = 2;
/** Missed days older than this are not shown (the server sends only these). */
export const MISSED_DAYS = 7;

export const REPEAT_COPY = {
  heading: "Repeating",
  newRepeating: "New repeating",
  /** UX-08: the section on a project with no repeating task yet, so the first one can be added. */
  none: "None yet",
  subtasksReset: "Ticks reset each repeat",
  missedFootnote: "Older than 7 days are cleared.",
  skipAll: "Skip all",
  notDueHint: "Not due today",
} as const;

export function isRepeatRow<T extends RepeatRowLike>(t: T): t is RepeatRow<T> {
  return !!t.repeat;
}

/**
 * The plain rows and the repeating rows, each in the order they came. A repeating row that `ended` counts as plain
 * (FEAT-25).
 */
export function splitRepeating<T extends RepeatRowLike>(tasks: readonly T[], ended: (t: T) => boolean = () => false): { plain: T[]; repeating: RepeatRow<T>[] } {
  const plain: T[] = [];
  const repeating: RepeatRow<T>[] = [];
  for (const t of tasks) {
    if (isRepeatRow(t) && !ended(t)) repeating.push(t);
    else plain.push(t);
  }
  return { plain, repeating };
}

/** Today's copy is ticked. Read from the row's status, so an optimistic tick shows at once. */
export function doneToday(t: RepeatRow<RepeatRowLike>): boolean {
  return t.repeat.due_today && t.status === "Complete";
}

/**
 * FEAT-25: "3 of 6" of a repeat that ends after N times, else null. The server's count, plus or minus today's tick
 * while that is on its way.
 */
export function repeatProgress(t: RepeatRowLike): { done: number; total: number } | null {
  const r = t.repeat;
  if (!r?.progress) return null;
  const { done, total } = r.progress;
  const ticked = t.status === "Complete";
  // A finished repeat comes back as its last copy, which isn't due today but can still be unticked.
  const counted = r.due_today ? r.done_today : done >= total;
  return { done: Math.min(total, Math.max(0, done + Number(ticked) - Number(counted))), total };
}

/** FEAT-25: every one of its N times is done: it belongs with the done tasks. */
export function repeatFinished(t: RepeatRowLike): boolean {
  const p = repeatProgress(t);
  return !!p && p.done >= p.total;
}

/** FEAT-25: ticking today's copy is the last of its N times. */
export function finishesNow(t: RepeatRowLike): boolean {
  const p = repeatProgress(t);
  return !!p && t.status !== "Complete" && p.done + 1 >= p.total;
}

export const progressText = (p: { done: number; total: number }) => `${p.done} of ${p.total}`;
/** FEAT-25: the segment bar is drawn up to this many times; above it the words say it alone. */
export const PROGRESS_BAR_MAX = 10;
/** FEAT-25: how long "All 6 done. Nice run!" stays before the row is with the done tasks. */
export const FINISHED_MS = 4000;

/** Due today and not ticked yet. */
export function openToday(t: RepeatRow<RepeatRowLike>): boolean {
  return t.repeat.due_today && t.status !== "Complete";
}

/** The section order (BD-Spec): due today and open, then done today, then not due, soonest first. */
export function sortRepeating<T extends RepeatRowLike>(rows: readonly RepeatRow<T>[]): RepeatRow<T>[] {
  // One that just finished keeps its place while its message shows.
  const rank = (t: RepeatRow<T>) => (openToday(t) || repeatFinished(t) ? 0 : doneToday(t) ? 1 : 2);
  return [...rows].sort((a, b) => {
    const r = rank(a) - rank(b);
    if (r) return r;
    if (a.repeat.occurrence_date !== b.repeat.occurrence_date) return a.repeat.occurrence_date < b.repeat.occurrence_date ? -1 : 1;
    return a.title.localeCompare(b.title);
  });
}

const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"] as const;
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"] as const;
/** Monday first, as the week is read. */
const WEEK_ORDER = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"] as const;
const SHORT: Record<string, string> = {
  Monday: "Mon",
  Tuesday: "Tue",
  Wednesday: "Wed",
  Thursday: "Thu",
  Friday: "Fri",
  Saturday: "Sat",
  Sunday: "Sun",
};

function parts(date: string): { weekday: number; day: number; month: number } {
  const [y, m, d] = date.split("-").map(Number);
  const at = new Date(Date.UTC(y, m - 1, d));
  return { weekday: at.getUTCDay(), day: d, month: m };
}

/** "Thu 17" (a local `YYYY-MM-DD`). */
export function dayLabel(date: string): string {
  const p = parts(date);
  return `${WEEKDAYS[p.weekday]} ${p.day}`;
}

/** "Mon 14 Dec". */
export function fullDayLabel(date: string): string {
  const p = parts(date);
  return `${WEEKDAYS[p.weekday]} ${p.day} ${MONTHS[p.month - 1]}`;
}

/** The days of a weekly repeat, Monday first, deduplicated. */
function weekDays(days: readonly string[] | null): string[] {
  const set = new Set(days ?? []);
  return WEEK_ORDER.filter((d) => set.has(d));
}

type OldWords = Pick<RepeatInfo, "every" | "days" | "month_day">;

export interface RepeatWords {
  /** "Every 2 weeks · Mon, Thu". */
  long: string;
  /** For a narrow board column: "2 wks · Mon, Thu". */
  short: string;
  /** Read out: "Every 2 weeks on Mon and Thu, until Mar 30". */
  full: string;
}

/** FEAT-25: a row's badge. A row from an older backend has no rule, only the old words. */
export function repeatWords(r: OldWords & { rrule?: string | null }, today: string = localDate()): RepeatWords {
  const rule = parseRule(r.rrule);
  if (rule) return { ...ruleBadge(rule), full: repeatSentence(rule, today) };
  const badge = repeatBadge(r);
  return { long: badge, short: badge, full: `Repeats ${badge}` };
}

/** The badge in the old words (BD-Rows): "Daily", "Weekly · Wed", "Mon, Thu", "Weekdays", "Monthly · 15th". */
export function repeatBadge(r: OldWords): string {
  if (r.every === "Day") return "Daily";
  if (r.every === "Month") return r.month_day ? `Monthly · ${ordinal(r.month_day)}` : "Monthly";
  const days = weekDays(r.days);
  if (days.length === 7) return "Daily";
  if (days.length === 5 && !days.includes("Saturday") && !days.includes("Sunday")) return "Weekdays";
  if (days.length === 1) return `Weekly · ${SHORT[days[0]]}`;
  if (days.length === 0) return "Weekly";
  return days.map((d) => SHORT[d]).join(", ");
}

/** The delete dialog's "This task repeats daily." words: "every 2 weeks on Mon and Thu", "daily", "every Wed". */
export function repeatsText(r: OldWords & { rrule?: string | null }, today: string = localDate()): string {
  const rule = parseRule(r.rrule);
  if (rule) return repeatSentence(rule, today).replace(/^E/, "e");
  if (r.every === "Day") return "daily";
  if (r.every === "Month") return r.month_day ? `monthly, on the ${ordinal(r.month_day)}` : "monthly";
  const days = weekDays(r.days).map((d) => SHORT[d]);
  if (days.length === 7) return "daily";
  if (days.length === 0) return "weekly";
  if (days.length === 1) return `every ${days[0]}`;
  return `every ${days.slice(0, -1).join(", ")} and ${days[days.length - 1]}`;
}

/** "Thu 24 Dec", plus the year when it isn't `today`'s year ("Fri 1 Jan 2027"). */
function dueDate(date: string, today?: string): string {
  const label = fullDayLabel(date);
  return today && date.slice(0, 4) !== today.slice(0, 4) ? `${label} ${date.slice(0, 4)}` : label;
}

/**
 * The due day of a repeat's copy (Dec 24 feedback: "the deadline should be visible what day"): "today, Thu 24 Dec",
 * "tomorrow, Fri 25 Dec", "Mon 28 Dec". Without `today` (the user's local `YYYY-MM-DD`) only the date.
 */
export function dueDayText(date: string, today?: string): string {
  const day = dueDate(date, today);
  if (!today) return day;
  if (date === today) return `today, ${day}`;
  if (date === addDays(today, 1)) return `tomorrow, ${day}`;
  return day;
}

export interface RepeatMeta {
  /** "Due today, Thu 24 Dec" (accent bold), "Done 08:12 · Next due tomorrow, Fri 25 Dec", "Due Mon 28 Dec". */
  text: string;
  /** Draw it in the accent colour (due today, open). */
  accent: boolean;
}

/** The row's when-words. `tz` reads the tick's clock time (tests pin it); `today` adds "today"/"tomorrow". */
export function repeatMeta(t: RepeatRow<RepeatRowLike>, tz?: string, today?: string): RepeatMeta {
  const r = t.repeat;
  if (openToday(t)) return { text: `Due ${dueDayText(r.occurrence_date, today ?? r.occurrence_date)}`, accent: true };
  if (doneToday(t)) {
    const at = t.completedAt ? `Done ${clockTime(t.completedAt, tz)}` : "Done";
    return { text: r.next_date ? `${at} · Next due ${dueDayText(r.next_date, today ?? r.occurrence_date)}` : at, accent: false };
  }
  // Not due today: the row is the next copy (or, when the repeat has ended, its last missed one).
  if (r.next_date === null) return { text: "No more repeats", accent: false };
  return { text: `Due ${dueDayText(r.occurrence_date, today)}`, accent: false };
}

export interface CopyDue {
  /** "Due today, Thu 24 Dec", "Due tomorrow, Fri 25 Dec", "Due Mon 28 Dec", "Was due Wed 23 Dec". */
  text: string;
  /** Past its day: drawn with the clock icon (overdue is neutral, never red). */
  late: boolean;
}

/**
 * The due day of one repeating copy in a plain task list (Today's Recent Tasks): each copy is its own row there,
 * so the day tells "Water plants" today from yesterday's missed one and tomorrow's. `due` is the copy's
 * `due_date` (23:59 local on its day). Null when it has none.
 */
export function copyDue(due: string | Date | null | undefined, now: Date = new Date(), tz?: string): CopyDue | null {
  if (!due) return null;
  const d = due instanceof Date ? due : new Date(due);
  if (Number.isNaN(d.getTime())) return null;
  const off = dayOffset(d, now, tz);
  const day = shortDate(d, now, tz);
  if (off === 0) return { text: `Due today, ${day}`, late: false };
  if (off === 1) return { text: `Due tomorrow, ${day}`, late: false };
  if (off < 0) return { text: `Was due ${day}`, late: true };
  return { text: `Due ${day}`, late: false };
}

/** The user's local `YYYY-MM-DD` for `now` (the server's repeat dates are in the same zone). */
export function localDate(now: Date = new Date(), tz?: string): string {
  const p = localParts(now, tz);
  return `${p.year}-${String(p.month).padStart(2, "0")}-${String(p.day).padStart(2, "0")}`;
}

/** "2 missed". */
export const missedText = (n: number) => `${n} missed`;

/** The section header's counts (BD-Project): "1 due today · 4 total". */
/**
 * UX-08: the project page's Repeating section shows when the project has repeating tasks, and also with none
 * on a project that isn't archived, because its "+ New repeating" is the way to add the first one.
 */
export function showRepeatingSection(count: number, projectStatus: string): boolean {
  return count > 0 || projectStatus !== "archived";
}

export function repeatCounts(rows: readonly RepeatRow<RepeatRowLike>[]): string {
  if (rows.length === 0) return REPEAT_COPY.none;
  const due = rows.filter(openToday).length;
  return `${due} due today · ${rows.length} total`;
}

/** Three, then everything once expanded; the toggle row's words. */
export function repeatView<T>(
  rows: readonly T[],
  expanded: boolean,
  preview = REPEAT_PREVIEW,
  noun = " repeating"
): { shown: T[]; toggle: string | null } {
  if (rows.length <= preview) return { shown: [...rows], toggle: null };
  if (expanded) return { shown: [...rows], toggle: "Show fewer" };
  return { shown: rows.slice(0, preview), toggle: `Show ${rows.length - preview} more${noun}` };
}

/**
 * The block's "all done" line (BD-Boards): every copy due today is ticked and at least one was due.
 * "Repeating done for today · Next: Water plants, Thu 17 Dec", or without a next one, "Repeating done for today".
 */
export function allDoneLine(rows: readonly RepeatRow<RepeatRowLike>[]): string | null {
  if (!rows.some((t) => t.repeat.due_today) || rows.some(openToday)) return null;
  let next: { title: string; date: string } | null = null;
  for (const t of rows) {
    const date = t.repeat.due_today ? t.repeat.next_date : t.repeat.occurrence_date;
    if (!date) continue;
    if (!next || date < next.date) next = { title: t.title, date };
  }
  return next ? `Repeating done for today · Next: ${next.title}, ${fullDayLabel(next.date)}` : "Repeating done for today";
}

/** Days from `today` to Sunday (0 on a Sunday), from a local `YYYY-MM-DD`. */
function daysToSunday(today: string): number {
  return (7 - parts(today).weekday) % 7;
}

function addDays(date: string, n: number): string {
  const [y, m, d] = date.split("-").map(Number);
  const at = new Date(Date.UTC(y, m - 1, d + n));
  return at.toISOString().slice(0, 10);
}

export interface RepeatFilterRow extends RepeatRowLike {
  priority: string;
  user_id?: string;
  assignee_id?: string | null;
}

/**
 * Does a repeating row pass the board's filters (BD-Boards)? The block ignores Sort. Due: "No date" never
 * matches (a repeat always has one), "Overdue" = has missed days, "Today" = due today, "This week" = its copy
 * falls by Sunday. Status: Complete = done today, Pending = not done today, Overdue = has missed days.
 * "Me": the person who made it (a repeating task has no assignee).
 */
export function repeatMatches(t: RepeatRow<RepeatFilterRow>, f: BoardFilterSet, ctx: { today: string; userId: string }): boolean {
  const r = t.repeat;
  const missed = r.missed.length > 0;
  if (f.status.length) {
    const ok =
      (f.status.includes("Complete") && doneToday(t)) ||
      (f.status.includes("Pending") && !doneToday(t)) ||
      (f.status.includes("Overdue") && missed);
    if (!ok) return false;
  }
  if (f.priority.length && !f.priority.includes(t.priority as never)) return false;
  if (f.due.length) {
    const sunday = addDays(ctx.today, daysToSunday(ctx.today));
    const ok = f.due.some((b) => {
      if (b === "none") return false;
      if (b === "overdue") return missed;
      if (b === "today") return r.due_today;
      return r.due_today || r.occurrence_date <= sunday;
    });
    if (!ok) return false;
  }
  if (f.assignee === "me" && (t.assignee_id ?? t.user_id) !== ctx.userId) return false;
  const q = f.q.trim().toLowerCase();
  if (q && !t.title.toLowerCase().includes(q)) return false;
  return true;
}

/** "Repeating" collapsed state, remembered per project (page) or per board column. */
export function collapseKey(scope: "page" | "board", projectId: string): string {
  return `gid:repeating:${scope}:${projectId}`;
}

export function readCollapsed(key: string, fallback: boolean): boolean {
  try {
    const v = globalThis.localStorage?.getItem(key);
    return v === null || v === undefined ? fallback : v === "1";
  } catch {
    return fallback;
  }
}

export function writeCollapsed(key: string, collapsed: boolean): void {
  try {
    globalThis.localStorage?.setItem(key, collapsed ? "1" : "0");
  } catch {
    /* private mode: the choice lasts for this visit only */
  }
}

export interface RepeatDeleteCopy {
  /** "Delete “Sweep floor”?" */
  title: string;
  /** "This task repeats daily." */
  body: string;
  /** Under "Only this task". */
  oneDetail: string;
  /** Under "This and every repeat". */
  allDetail: string;
}

/** BD-Rows delete dialog: the same two choices as before, with plain consequences. */
export function repeatDeleteCopy(t: RepeatRow<RepeatRowLike>): RepeatDeleteCopy {
  const r = t.repeat;
  const day = fullDayLabel(r.occurrence_date);
  let oneDetail: string;
  if (r.due_today) {
    const back = r.next_date ? (r.next_date === addDays(r.occurrence_date, 1) ? "tomorrow" : `on ${dayLabel(r.next_date)}`) : null;
    oneDetail = back ? `Removes today, ${day}. It comes back ${back}.` : `Removes today, ${day}.`;
  } else {
    oneDetail = `Removes ${day}. The repeats after it stay.`;
  }
  return {
    title: `Delete “${t.title}”?`,
    body: `This task repeats ${repeatsText(r)}.`,
    oneDetail,
    allDetail: "Stops it for good. Past ticks stay in your history.",
  };
}
