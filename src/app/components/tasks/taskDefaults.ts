/**
 * UX-08: a new task's Start date (required once Repeat is on) starts as today: local midnight, the same value
 * the date picker gives for a picked day, so the BE reads it as today in the owner's zone.
 */
export function todayStartIso(now: Date = new Date()): string {
  return new Date(now.getFullYear(), now.getMonth(), now.getDate()).toISOString();
}
