import { isChanged, type KeyMap, type ShortcutId } from "./shortcuts";

/** FEAT-34 tips: "Next time, press D to mark done", after the same thing was clicked three times in a week. Kept on this device. */
export interface KeyUse {
  /** When each action was last done with the mouse. */
  mouse: Partial<Record<ShortcutId, number[]>>;
  /** How often its key was used. */
  keys: Partial<Record<ShortcutId, number>>;
  /** The last tip. */
  shown: number;
}
export const NO_USE: KeyUse = { mouse: {}, keys: {}, shown: 0 };
export const TIP_AFTER = 3;
export const TIP_MS = 8_000;
/** How long after another message a tip waits. */
export const TIP_QUIET_MS = 10_000;
const WEEK_MS = 7 * 24 * 60 * 60_000;

const TIPPED: ReadonlySet<ShortcutId> = new Set<ShortcutId>(["done", "star", "new", "search", "due", "select"]);
const sameDay = (a: number, b: number) => new Date(a).toDateString() === new Date(b).toDateString();

export function withMouse(u: KeyUse, id: ShortcutId, now: number): KeyUse {
  if (!TIPPED.has(id)) return u;
  const recent = (u.mouse[id] ?? []).filter((t) => now - t < WEEK_MS);
  return { ...u, mouse: { ...u.mouse, [id]: [...recent, now].slice(-TIP_AFTER) } };
}
export const withKeyUse = (u: KeyUse, id: ShortcutId): KeyUse => ({ ...u, keys: { ...u.keys, [id]: Math.min(99, (u.keys[id] ?? 0) + 1) } });
/** Shown: one is enough for today, and that action starts from nothing. */
export const withTip = (u: KeyUse, id: ShortcutId, now: number): KeyUse => ({ ...u, shown: now, mouse: { ...u.mouse, [id]: [] } });

/** A tip only for a key that is still the default, isn't known yet, and once a day at most. */
export function tipIsDue(u: KeyUse, id: ShortcutId, keys: KeyMap, now: number): boolean {
  return TIPPED.has(id) && !!keys[id] && !isChanged(keys, id) && (u.keys[id] ?? 0) < TIP_AFTER && (u.mouse[id] ?? []).filter((t) => now - t < WEEK_MS).length >= TIP_AFTER && !(u.shown && sameDay(u.shown, now));
}
export const knowsKeys = (u: KeyUse) => Object.keys(u.keys).length >= TIP_AFTER;

const keyFor = (userId: string) => `gid_key_use:${userId}`;
export function readUse(userId: string): KeyUse {
  try {
    const v = JSON.parse(localStorage.getItem(keyFor(userId)) ?? "null") as Partial<KeyUse> | null;
    return v && typeof v === "object" ? { mouse: v.mouse ?? {}, keys: v.keys ?? {}, shown: Number(v.shown) || 0 } : NO_USE;
  } catch {
    return NO_USE;
  }
}
export function saveUse(userId: string, u: KeyUse): void {
  try {
    localStorage.setItem(keyFor(userId), JSON.stringify(u));
  } catch {
    // Private mode: tips start over next time.
  }
}
