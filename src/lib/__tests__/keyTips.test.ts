import { describe, expect, it } from "vitest";
import { NO_USE, knowsKeys, tipIsDue, withKeyUse, withMouse, withTip, type KeyUse } from "../keyTips";
import { DEFAULT_KEYS, type ShortcutId } from "../shortcuts";

const DAY = 24 * 60 * 60_000;
const NOW = new Date(2027, 0, 2, 12).getTime();
const clicks = (id: ShortcutId, times: number[], u: KeyUse = NO_USE) => times.reduce((x, t) => withMouse(x, id, t), u);

describe("FEAT-34 tips", () => {
  it("come after the same click three times in seven days", () => {
    expect(tipIsDue(clicks("done", [NOW, NOW]), "done", DEFAULT_KEYS, NOW)).toBe(false);
    expect(tipIsDue(clicks("done", [NOW - 2 * DAY, NOW - DAY, NOW]), "done", DEFAULT_KEYS, NOW)).toBe(true);
    expect(tipIsDue(clicks("done", [NOW - 8 * DAY, NOW - DAY, NOW]), "done", DEFAULT_KEYS, NOW)).toBe(false);
  });
  it("only for the six actions, and not for a key I changed or know", () => {
    const u = clicks("done", [NOW, NOW, NOW]);
    expect(clicks("comment", [NOW, NOW, NOW])).toEqual(NO_USE);
    expect(tipIsDue(u, "done", { ...DEFAULT_KEYS, done: "G" }, NOW)).toBe(false);
    expect(tipIsDue(u, "done", { ...DEFAULT_KEYS, done: null }, NOW)).toBe(false);
    const known = ["done", "done", "done"].reduce((x, id) => withKeyUse(x, id as ShortcutId), u);
    expect(tipIsDue(known, "done", DEFAULT_KEYS, NOW)).toBe(false);
  });
  it("one a day at most, and that action starts over", () => {
    const u = withTip(clicks("star", [NOW, NOW, NOW], clicks("done", [NOW, NOW, NOW])), "done", NOW);
    expect(tipIsDue(u, "star", DEFAULT_KEYS, NOW + 60_000)).toBe(false);
    expect(tipIsDue(u, "star", DEFAULT_KEYS, NOW + DAY)).toBe(true);
    expect(tipIsDue(u, "done", DEFAULT_KEYS, NOW + DAY)).toBe(false);
  });
  it("three different keys are enough to hide the hint in empty lists", () => {
    const two = withKeyUse(withKeyUse(withKeyUse(NO_USE, "done"), "done"), "star");
    expect(knowsKeys(two)).toBe(false);
    expect(knowsKeys(withKeyUse(two, "new"))).toBe(true);
  });
});
