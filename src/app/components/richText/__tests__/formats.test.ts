import { describe, expect, it } from "vitest";
import { BUBBLE, FORMATS, INSERT, PHONE_MORE, PHONE_ROW, formatOfKey, keyText, lineShortcut, type FormatId } from "../formats";

const press = (code: string, key: string, mods: Partial<Record<"ctrlKey" | "metaKey" | "shiftKey" | "altKey", boolean>> = {}, altGraph = false) => ({
  code,
  key,
  ctrlKey: false,
  metaKey: false,
  shiftKey: false,
  altKey: false,
  ...mods,
  getModifierState: (k: string) => altGraph && k === "AltGraph",
});

describe("FEAT-30 formats", () => {
  it("offers all thirteen, by mouse and by thumb", () => {
    const all = Object.keys(FORMATS).sort();
    expect(all).toHaveLength(13);
    expect([...new Set([...BUBBLE.flat(), ...INSERT])].sort()).toEqual(all);
    expect([...PHONE_ROW.flat(), ...PHONE_MORE].sort()).toEqual(all);
  });
  it("knows its keys on both kinds of computer", () => {
    expect(formatOfKey(press("KeyB", "b", { ctrlKey: true }), false)).toBe("bold");
    expect(formatOfKey(press("KeyB", "b", { metaKey: true }), true)).toBe("bold");
    expect(formatOfKey(press("KeyB", "b", { ctrlKey: true }), true)).toBeNull();
    expect(formatOfKey(press("Digit8", "*", { ctrlKey: true, shiftKey: true }), false)).toBe("ul");
    expect(formatOfKey(press("Digit1", "¡", { metaKey: true, altKey: true }), true)).toBe("h1");
    expect(formatOfKey(press("KeyC", "ç", { metaKey: true, altKey: true }), true)).toBe("codeblock");
    expect(formatOfKey(press("KeyC", "c", { ctrlKey: true }), false)).toBeNull();
    expect(formatOfKey(press("KeyB", "b"), false)).toBeNull();
    // AltGr+1 on a European keyboard types a character.
    expect(formatOfKey(press("Digit1", "¹", { ctrlKey: true, altKey: true }, true), false)).toBeNull();
    // A Dvorak "b" is on the N key.
    expect(formatOfKey(press("KeyN", "b", { ctrlKey: true }), false)).toBe("bold");
    expect(keyText("ul", false)).toBe("Ctrl+Shift+8");
    expect(keyText("h1", true)).toBe("⌘⌥1");
    expect(keyText("divider", true)).toBe("");
  });
  it("turns what is typed at the start of a line", () => {
    const id = (s: string) => lineShortcut(s)?.id ?? null;
    expect((["# ", "## ", "- ", "* ", "1. ", "[] ", "[ ] ", "> ", "``` ", "--- "] as const).map(id)).toEqual<(FormatId | null)[]>([
      "h1", "h2", "ul", "ul", "ol", "check", "check", "quote", "codeblock", "divider",
    ]);
    expect(lineShortcut("7. ")).toEqual({ id: "ol", start: 7 });
    expect(lineShortcut("[x] ")).toEqual({ id: "check", checked: true });
    for (const no of ["#", "#a ", "a # ", "1.", "-", "(1) ", ""]) expect(id(no)).toBeNull();
  });
});
