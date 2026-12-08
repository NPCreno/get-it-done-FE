import { localParts } from "@/lib/whenLabel";

/**
 * R6: calendar days in a zone, for the today and month keys and the month card. The device zone is the one the R3
 * views send as `tz` (`browserTimeZone()`), so the FE and the BE agree on which day it is.
 */

const pad = (n: number) => String(n).padStart(2, "0");

/** "YYYY-MM-DD" of `now` in `tz`. */
export function localDateIn(tz: string, now: Date = new Date()): string {
  const p = localParts(now, tz);
  return `${p.year}-${pad(p.month)}-${pad(p.day)}`;
}

/** "YYYY-MM" of `now` in `tz`. */
export function localMonthIn(tz: string, now: Date = new Date()): string {
  const p = localParts(now, tz);
  return `${p.year}-${pad(p.month)}`;
}

/** Milliseconds until the next local midnight in `tz` (at least 1 s, at most a day and an hour for DST). */
export function msUntilNextLocalDay(tz: string, now: Date = new Date()): number {
  const p = localParts(now, tz);
  const left = ((23 - p.hour) * 60 + (59 - p.minute)) * 60_000 + (60_000 - (now.getTime() % 60_000));
  return Math.min(Math.max(left, 1_000), 25 * 3_600_000);
}

/** The month before or after "YYYY-MM". */
export function shiftMonth(month: string, by: number): string {
  const [y, m] = month.split("-").map(Number);
  const i = y * 12 + (m - 1) + by;
  return `${Math.floor(i / 12)}-${pad((i % 12) + 1)}`;
}
