/**
 * R5 (board 14): the date popover's month grid, in the browser's local zone. Monday first (M T W T F S S),
 * whole weeks from the Monday on or before the 1st to the Sunday on or after the last day, so other-month
 * days fill the first and last rows. Pure: every date is built with `new Date(y, m, d)` (local midnight).
 */

const MONTHS_LONG = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
] as const;
const WEEKDAYS_LONG = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"] as const;

/** The column headings, Monday first, with the names screen readers get. */
export const CALENDAR_WEEKDAYS = [
  { short: "M", long: "Monday" },
  { short: "T", long: "Tuesday" },
  { short: "W", long: "Wednesday" },
  { short: "T", long: "Thursday" },
  { short: "F", long: "Friday" },
  { short: "S", long: "Saturday" },
  { short: "S", long: "Sunday" },
] as const;

export interface CalendarCell {
  date: Date;
  day: number;
  /** "YYYY-MM-DD", stable across renders. */
  key: string;
  /** In the month before or after the one shown (drawn `text-secondary` at 0.6). */
  outside: boolean;
  today: boolean;
  selected: boolean;
  /** Before `minDate` (the pickers keep today's rule: no day before today) or after `maxDate`. */
  disabled: boolean;
}

export interface CalendarMonth {
  year: number;
  /** 0–11. */
  month: number;
  /** "November 2026". */
  label: string;
  cells: CalendarCell[];
}

const pad = (n: number) => String(n).padStart(2, "0");
export const dayKey = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const sameDay = (a: Date | null | undefined, b: Date) => !!a && dayKey(a) === dayKey(b);

/** Local midnight of `d`'s calendar day. */
export function startOfDay(d: Date): Date {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate());
}

/** The month `delta` months from (year, month), normalised. */
export function addMonths(year: number, month: number, delta: number): { year: number; month: number } {
  const d = new Date(year, month + delta, 1);
  return { year: d.getFullYear(), month: d.getMonth() };
}

export function calendarMonth(
  year: number,
  month: number,
  opts: { today: Date; selected?: Date | null; minDate?: Date | null; maxDate?: Date | null }
): CalendarMonth {
  const first = new Date(year, month, 1);
  const last = new Date(year, month + 1, 0);
  const lead = (first.getDay() + 6) % 7; // Monday = 0
  const trail = 6 - ((last.getDay() + 6) % 7);
  const min = opts.minDate ? startOfDay(opts.minDate) : null;
  const max = opts.maxDate ? startOfDay(opts.maxDate) : null;
  const cells: CalendarCell[] = [];
  for (let i = -lead; i < last.getDate() + trail; i++) {
    const date = new Date(year, month, 1 + i);
    cells.push({
      date,
      day: date.getDate(),
      key: dayKey(date),
      outside: date.getMonth() !== first.getMonth(),
      today: sameDay(opts.today, date),
      selected: sameDay(opts.selected, date),
      disabled: (!!min && date < min) || (!!max && date > max),
    });
  }
  return { year: first.getFullYear(), month: first.getMonth(), label: `${MONTHS_LONG[first.getMonth()]} ${first.getFullYear()}`, cells };
}

/** A day button's name: "Wednesday 18 November 2026". */
export function dayName(d: Date): string {
  return `${WEEKDAYS_LONG[d.getDay()]} ${d.getDate()} ${MONTHS_LONG[d.getMonth()]} ${d.getFullYear()}`;
}

/** "17:00" for a date (24-hour, local). */
export function timeOf(d: Date): string {
  return `${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

/**
 * The time field's text as hours and minutes, or null. Accepts "17:00", "7:05", "1700" and "705"
 * (24-hour, the board's "17:00"); anything else is not a time.
 */
export function parseTime(text: string): { hours: number; minutes: number } | null {
  const t = text.trim();
  const m = /^(\d{1,2}):?(\d{2})$/.exec(t);
  if (!m) return null;
  const hours = Number(m[1]);
  const minutes = Number(m[2]);
  if (hours > 23 || minutes > 59) return null;
  return { hours, minutes };
}

/** `day` (any time) at the given clock time, local. */
export function atTime(day: Date, time: { hours: number; minutes: number }): Date {
  return new Date(day.getFullYear(), day.getMonth(), day.getDate(), time.hours, time.minutes);
}

/** Arrow-key moves in the grid: ±1 day left/right, ±7 days up/down. */
export function moveDay(d: Date, key: string): Date | null {
  const step = key === "ArrowLeft" ? -1 : key === "ArrowRight" ? 1 : key === "ArrowUp" ? -7 : key === "ArrowDown" ? 7 : 0;
  return step ? new Date(d.getFullYear(), d.getMonth(), d.getDate() + step) : null;
}
