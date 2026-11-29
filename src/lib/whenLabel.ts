/**
 * R3 (plan 55-R3b §3): the date words boards 08 and 09 use, in ONE place. Everything is computed in the
 * user's local zone (or `tz`, for tests), in the boards' day-month order ("Thu 12 Nov"). A time of day is
 * never shown in a due label. Names are fixed English, not `Intl`'s, so "Sep" never becomes "Sept".
 */

const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"] as const;
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"] as const;
const DAY_MS = 86_400_000;

/** The browser's IANA zone; "UTC" when unknown (the server's default too). */
export function browserTimeZone(): string {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";
  } catch {
    return "UTC";
  }
}

interface LocalParts {
  year: number;
  month: number; // 1–12
  day: number;
  hour: number;
  minute: number;
  /** Days since the epoch for this calendar date (for whole-day differences). */
  dayIndex: number;
  weekday: number; // 0 = Sunday
}

const formatters = new Map<string, Intl.DateTimeFormat>();

function formatterFor(tz: string | undefined): Intl.DateTimeFormat {
  const key = tz ?? "";
  let f = formatters.get(key);
  if (!f) {
    f = new Intl.DateTimeFormat("en-US", {
      timeZone: tz,
      year: "numeric",
      month: "numeric",
      day: "numeric",
      hour: "numeric",
      minute: "numeric",
      hourCycle: "h23",
    });
    formatters.set(key, f);
  }
  return f;
}

/** The calendar date and clock time of `d` in `tz` (the browser's zone when omitted). */
export function localParts(d: Date, tz?: string): LocalParts {
  const parts = formatterFor(tz).formatToParts(d);
  const n = (type: string) => Number(parts.find((p) => p.type === type)?.value ?? 0);
  const year = n("year");
  const month = n("month");
  const day = n("day");
  const dayIndex = Math.floor(Date.UTC(year, month - 1, day) / DAY_MS);
  return { year, month, day, hour: n("hour") % 24, minute: n("minute"), dayIndex, weekday: new Date(dayIndex * DAY_MS).getUTCDay() };
}

const toDate = (v: string | Date): Date => (v instanceof Date ? v : new Date(v));
const pad = (n: number) => String(n).padStart(2, "0");

/** Whole calendar days from `now` to `d` in the zone: 0 today, 1 tomorrow, −1 yesterday. */
export function dayOffset(d: string | Date, now: Date, tz?: string): number {
  return localParts(toDate(d), tz).dayIndex - localParts(now, tz).dayIndex;
}

/** "12 Nov", or "12 Nov 2025" outside the current year. */
function dayMonth(p: LocalParts, nowYear: number): string {
  return `${p.day} ${MONTHS[p.month - 1]}${p.year === nowYear ? "" : ` ${p.year}`}`;
}

/** "Thu 12 Nov", plus the year outside the current one. Board 09's "Started Mon 19 Oct". */
export function shortDate(d: string | Date, now: Date = new Date(), tz?: string): string {
  const p = localParts(toDate(d), tz);
  return `${WEEKDAYS[p.weekday]} ${dayMonth(p, localParts(now, tz).year)}`;
}

export interface WhenLabel {
  text: string;
  /** Past its day: drawn with the clock icon, still neutral grey (board 01). */
  late: boolean;
}

/**
 * A due date: "Today", "Tomorrow", "Was due Fri" (the last 6 days), "Was due 12 Nov" (before that),
 * "Thu 12 Nov" (later), "No date". The year is added outside the current year.
 */
export function whenLabel(due: string | Date | null | undefined, now: Date = new Date(), tz?: string): WhenLabel {
  if (!due) return { text: "No date", late: false };
  const d = toDate(due);
  if (Number.isNaN(d.getTime())) return { text: "No date", late: false };
  const off = dayOffset(d, now, tz);
  const p = localParts(d, tz);
  const year = localParts(now, tz).year;
  if (off === 0) return { text: "Today", late: false };
  if (off === 1) return { text: "Tomorrow", late: false };
  if (off < 0 && off >= -6) return { text: `Was due ${WEEKDAYS[p.weekday]}`, late: true };
  if (off < 0) return { text: `Was due ${dayMonth(p, year)}`, late: true };
  return { text: `${WEEKDAYS[p.weekday]} ${dayMonth(p, year)}`, late: false };
}

/** A relative past day: "today", "yesterday", "Thu" (the last 6 days), "12 Nov", "12 Nov 2025". */
function pastDay(at: string | Date, now: Date, tz?: string): string {
  const d = toDate(at);
  const off = dayOffset(d, now, tz);
  const p = localParts(d, tz);
  if (off === 0) return "today";
  if (off === -1) return "yesterday";
  if (off < 0 && off >= -6) return WEEKDAYS[p.weekday];
  return dayMonth(p, localParts(now, tz).year);
}

/** A finished task: "Done today", "Done yesterday", "Done Thu", "Done 12 Nov", "Done 12 Nov 2025". */
export function doneLabel(completedAt: string | Date | null | undefined, now: Date = new Date(), tz?: string): string {
  if (!completedAt || Number.isNaN(toDate(completedAt).getTime())) return "Done";
  return `Done ${pastDay(completedAt, now, tz)}`;
}

/** A finished project's row meta (not drawn): "Finished today", "Finished Thu", "Finished 12 Nov". */
export function finishedLabel(finishedAt: string | Date | null | undefined, now: Date = new Date(), tz?: string): string {
  if (!finishedAt || Number.isNaN(toDate(finishedAt).getTime())) return "Finished";
  return `Finished ${pastDay(finishedAt, now, tz)}`;
}

/** "Today, 10:40", "Yesterday, 18:05", "Thu 12 Nov, 09:30" (24-hour), plus the year outside this year. */
export function lastWorkedLabel(at: string | Date, now: Date = new Date(), tz?: string): string {
  const d = toDate(at);
  const p = localParts(d, tz);
  const time = `${pad(p.hour)}:${pad(p.minute)}`;
  const off = dayOffset(d, now, tz);
  if (off === 0) return `Today, ${time}`;
  if (off === -1) return `Yesterday, ${time}`;
  return `${shortDate(d, now, tz)}, ${time}`;
}
