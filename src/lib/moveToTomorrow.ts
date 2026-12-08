import { localParts } from "@/lib/whenLabel";

/**
 * RD-5 (plan 57b §2.6): "Move to tomorrow" keeps the task's local clock time and moves its local date one day on,
 * in `tz` (the device zone the today query sends). Across a DST change the UTC instant moves by 23 or 25 hours, so
 * 09:00 stays 09:00. A wall time that doesn't exist tomorrow (inside a spring-forward gap) lands just after it.
 */

const MINUTE = 60_000;

/** The zone's offset from UTC at `ms`, in ms (local wall clock minus UTC), to the minute. */
function offsetAt(ms: number, tz: string): number {
  const p = localParts(new Date(ms), tz);
  return Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute) - (ms - (((ms % MINUTE) + MINUTE) % MINUTE));
}

/** The UTC instant of a local wall time (as UTC ms of the same fields) in `tz`. */
function fromWall(wall: number, tz: string): number {
  const first = wall - offsetAt(wall, tz);
  const second = wall - offsetAt(first, tz);
  return offsetAt(second, tz) === wall - second ? second : first;
}

/** The ISO instant one local day after `due`, at the same local time in `tz`. */
export function moveToTomorrow(due: string, tz: string): string {
  const ms = Date.parse(due);
  const p = localParts(new Date(ms), tz);
  const within = ((ms % MINUTE) + MINUTE) % MINUTE; // seconds and ms, the same in every zone
  const wall = Date.UTC(p.year, p.month - 1, p.day + 1, p.hour, p.minute);
  return new Date(fromWall(wall, tz) + within).toISOString();
}
