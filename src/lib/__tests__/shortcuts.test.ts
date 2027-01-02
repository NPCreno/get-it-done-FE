import { describe, expect, it } from "vitest";
import contract from "@/app/contracts/api-contract.json";
import { ShortcutsSchema } from "@/app/contracts/shortcuts";
import {
  ACTIONS,
  DEFAULT_KEYS,
  NO_CHANGES,
  ariaKey,
  changedCount,
  checkKey,
  comboOf,
  findActions,
  isSingle,
  isTyping,
  keysOf,
  refusedKey,
  showKey,
  swapped,
  withKey,
  type KeyPress,
} from "../shortcutRules";

const press = (key: string, extra: Partial<KeyPress> = {}): KeyPress => ({ key, ctrlKey: false, metaKey: false, altKey: false, shiftKey: false, ...extra });
const el = (o: object) => o as unknown as EventTarget;

describe("FEAT-34 shortcuts", () => {
  it("has a name for every action of the server, and a default that the server takes", () => {
    expect(ACTIONS.map((a) => a.id).sort()).toEqual(Object.keys(contract.shortcuts.defaults).sort());
    const ok = new RegExp(contract.shortcuts.keyPattern);
    for (const k of Object.values(DEFAULT_KEYS)) if (k) expect(k).toMatch(ok);
    const keys = Object.values(DEFAULT_KEYS).filter(Boolean);
    expect(new Set(keys).size).toBe(keys.length);
  });

  it("reads a press by the character typed", () => {
    expect(comboOf(press("d"))).toBe("D");
    expect(comboOf(press("D"))).toBe("D"); // Caps Lock
    expect(comboOf(press("L", { shiftKey: true }))).toBe("Shift+L");
    expect(comboOf(press("?", { shiftKey: true, code: "KeyM" }))).toBe("?"); // AZERTY
    expect(comboOf(press("g", { ctrlKey: true }))).toBe("Mod+G");
    expect(comboOf(press("g", { metaKey: true, shiftKey: true }))).toBe("Mod+Shift+G");
    expect(comboOf(press("é"))).toBe("É");
    expect(comboOf(press("ß"))).toBe("ß");
    expect(comboOf(press("+"))).toBe("+");
  });
  it("takes AltGr as typing, and Alt on a Mac by its key", () => {
    expect(comboOf(press("@", { ctrlKey: true, altKey: true, getModifierState: (k) => k === "AltGraph" }))).toBe("@");
    expect(comboOf(press("∂", { altKey: true, code: "KeyD" }), true)).toBe("Alt+D");
    expect(comboOf(press("Backspace"), true)).toBe("Delete");
    expect(comboOf(press("Backspace"))).toBeNull();
  });
  it("leaves the keys that have a job of their own", () => {
    for (const k of ["Enter", "Escape", "Tab", " ", "ArrowUp", "F5", "Shift"]) expect(comboOf(press(k))).toBeNull();
    expect(refusedKey(press("Shift"))).toBeNull();
    expect(refusedKey(press("F5"))).toBe("F5 belongs to the browser. Pick another key.");
    expect(refusedKey(press("ArrowUp"))).toBe("Arrow up has its own job. Pick another key.");
    expect(refusedKey(press(" "))).toMatch(/^Space/);
  });

  it("knows single keys and where somebody types", () => {
    expect(["D", "Shift+L", "?", "+"].every(isSingle)).toBe(true);
    expect(["Mod+G", "Alt+G", "Delete"].some(isSingle)).toBe(false);
    expect(isTyping(el({ tagName: "INPUT" }))).toBe(true);
    expect(isTyping(el({ tagName: "INPUT", type: "checkbox" }))).toBe(false);
    expect(isTyping(el({ tagName: "DIV", isContentEditable: true }))).toBe(true);
    expect(isTyping(el({ tagName: "BUTTON" }))).toBe(false);
  });

  it("saves only what was changed", () => {
    const g = withKey(NO_CHANGES, "done", "G");
    expect(g.keys).toEqual({ done: "G" });
    expect(changedCount(keysOf(g))).toBe(1);
    expect(withKey(g, "done", "D").keys).toEqual({});
    expect(withKey(NO_CHANGES, "done", null).keys).toEqual({ done: null });
    expect(ShortcutsSchema.safeParse(g).success).toBe(true);
  });
  it("gives a key to one action only", () => {
    expect(keysOf({ ...NO_CHANGES, keys: { done: "R" } })).toMatchObject({ done: "R", due: null });
    const s = swapped(NO_CHANGES, "done", "due");
    expect(keysOf(s)).toMatchObject({ done: "R", due: "D" });
    expect(s.keys).toEqual({ done: "R", due: "D" });
    // Trash never ends up on D.
    expect(keysOf(swapped(NO_CHANGES, "done", "trash"))).toMatchObject({ done: "Delete", trash: null });
  });

  it("says why a key can't be taken", () => {
    expect(checkKey(NO_CHANGES, "done", "G")).toEqual({ ok: true });
    expect(checkKey(NO_CHANGES, "done", "D")).toEqual({ ok: true });
    expect(checkKey(NO_CHANGES, "done", "R")).toEqual({ ok: false, why: "R is already Due date.", clash: "due" });
    expect(checkKey(NO_CHANGES, "done", "Mod+W")).toEqual({ ok: false, why: "Ctrl W belongs to the browser. Pick another key." });
    expect(checkKey(NO_CHANGES, "done", "Mod+K")).toMatchObject({ ok: false });
    expect(checkKey(NO_CHANGES, "done", "Mod+G")).toEqual({ ok: true });
    expect(checkKey(NO_CHANGES, "trash", "G")).toMatchObject({ ok: false });
    expect(checkKey(NO_CHANGES, "trash", "Mod+Delete")).toMatchObject({ ok: false });
    expect(checkKey(NO_CHANGES, "trash", "Q")).toEqual({ ok: true });
    expect(checkKey({ ...NO_CHANGES, single: false }, "done", "G")).toMatchObject({ why: "Single keys are off. Add Ctrl or Alt." });
  });

  it("writes a key for people and for screen readers", () => {
    expect(showKey("Mod+Shift+G")).toBe("Ctrl Shift G");
    expect(showKey("Mod+G", true)).toBe("⌘ G");
    expect(showKey("Delete")).toBe("Del");
    expect(showKey("+")).toBe("+");
    expect(showKey("Alt++")).toBe("Alt +");
    expect(ariaKey("Mod+G")).toBe("Control+G");
  });
  it("finds by name or by key", () => {
    expect(findActions("trash", DEFAULT_KEYS).map((a) => a.id)).toEqual(["trash"]);
    expect(findActions("del", DEFAULT_KEYS).map((a) => a.id)).toEqual(["trash"]);
    expect(findActions("", DEFAULT_KEYS)).toHaveLength(ACTIONS.length);
  });
});
