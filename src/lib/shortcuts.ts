import contract from "@/app/contracts/api-contract.json";
import type { Shortcuts } from "@/app/contracts/shortcuts";

/**
 * FEAT-34 keyboard shortcuts, the part every page needs: what a key press means and how a key is written. The names and
 * the rules for changing a key are in `shortcutRules.ts`. A key is stored as "Mod+Alt+Shift+G": "Mod" is Ctrl, or ⌘ on a Mac.
 */

export type ShortcutId = keyof typeof contract.shortcuts.defaults;
export type KeyMap = Readonly<Record<ShortcutId, string | null>>;

export const DEFAULT_KEYS: KeyMap = contract.shortcuts.defaults;
export const IDS = Object.keys(DEFAULT_KEYS) as ShortcutId[];
export const NO_CHANGES: Shortcuts = { single: true, tips: true, keys: {} };

// --------------------------------------------------------------- what was pressed

export interface KeyPress {
  key: string;
  code?: string;
  ctrlKey: boolean;
  metaKey: boolean;
  altKey: boolean;
  shiftKey?: boolean;
  getModifierState?: (key: string) => boolean;
}

const isLetter = (c: string) => c.length === 1 && c.toLowerCase() !== c.toUpperCase();

/** The key a press stands for, by the character typed ("?" is "?" on every keyboard); null for a key that can't be one. */
export function comboOf(e: KeyPress, mac = false): string | null {
  let key = e.key;
  // AltGr types characters: it isn't Ctrl+Alt.
  const typed = !!e.getModifierState?.("AltGraph");
  const alt = e.altKey && !typed;
  const mod = (e.ctrlKey || e.metaKey) && !typed;
  // Alt on a Mac changes the character ("∂"): the key itself counts.
  if (alt && mac) key = /^(?:Key|Digit)(.)$/.exec(e.code ?? "")?.[1] ?? key;
  if (key === "Backspace" && mac) key = "Delete";
  if (key !== "Delete" && ([...key].length !== 1 || /\s/.test(key))) return null;
  const upper = isLetter(key) ? key.toUpperCase() : key;
  const name = upper.length === key.length ? upper : key;
  const shift = e.shiftKey && (isLetter(key) || /^\d$/.test(key) || key === "Delete");
  return `${mod ? "Mod+" : ""}${alt ? "Alt+" : ""}${shift ? "Shift+" : ""}${name}`;
}

/** Letters, digits and signs on their own (or with Shift): what the switch turns off. */
export const isSingle = (combo: string) => !/^(Mod|Alt)\+./.test(combo) && !combo.endsWith("Delete");

/** Typing there: no shortcut fires. */
export function isTyping(target: EventTarget | null): boolean {
  const el = target as { tagName?: string; type?: string; isContentEditable?: boolean } | null;
  if (!el) return false;
  if (el.isContentEditable) return true;
  if (/^INPUT$/i.test(el.tagName ?? "")) return !/^(checkbox|radio|button)$/.test(el.type ?? "");
  return /^(TEXTAREA|SELECT)$/i.test(el.tagName ?? "");
}

// ---------------------------------------------------------------------- my keys

/** Every action's key now. A key given to one action is not another one's default any more. */
export function keysOf(s: Shortcuts): KeyMap {
  const taken = new Set(Object.values(s.keys));
  return Object.fromEntries(
    IDS.map((id) => {
      const own = s.keys[id];
      return [id, own !== undefined ? own : taken.has(DEFAULT_KEYS[id]) ? null : DEFAULT_KEYS[id]];
    })
  ) as KeyMap;
}
export const isChanged = (keys: KeyMap, id: ShortcutId) => keys[id] !== DEFAULT_KEYS[id];

// --------------------------------------------------------------- how it is written

export function showKey(combo: string, mac = false): string {
  const name: Record<string, string> = { Mod: mac ? "⌘" : "Ctrl", Alt: mac ? "⌥" : "Alt", Delete: "Del" };
  // "Mod++" is Ctrl and the plus sign.
  const parts = combo.endsWith("++") ? [...combo.slice(0, -2).split("+"), "+"] : combo === "+" ? ["+"] : combo.split("+");
  return parts.map((p) => name[p] ?? p).join(" ");
}
/** For `aria-keyshortcuts`. */
export const ariaKey = (combo: string, mac = false) => combo.replace(/^Mod\+/, mac ? "Meta+" : "Control+");
