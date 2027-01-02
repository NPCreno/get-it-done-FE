import contract from "@/app/contracts/api-contract.json";
import type { Shortcuts } from "@/app/contracts/shortcuts";
import { DEFAULT_KEYS, IDS, isSingle, keysOf, showKey, isChanged, type KeyMap, type KeyPress, type ShortcutId } from "./shortcuts";

export * from "./shortcuts";

/** FEAT-34: what can have a key, and which keys it can have. Loads with Settings, the "?" sheet and the tips. */

export type ShortcutGroup = "any" | "task" | "lists" | "timeline";
export const GROUPS: Record<ShortcutGroup, string> = { any: "Anywhere", task: "On a task", lists: "Lists and boards", timeline: "Timeline" };

export interface Action {
  id: ShortcutId;
  group: ShortcutGroup;
  label: string;
  /** "Next time, press D to …" */
  tip?: string;
}
export const ACTIONS: readonly Action[] = [
  { id: "help", group: "any", label: "Show shortcuts" },
  { id: "search", group: "any", label: "Search", tip: "search" },
  { id: "new", group: "any", label: "New task", tip: "add a task" },
  { id: "today", group: "any", label: "Go to Today" },
  { id: "done", group: "task", label: "Mark done", tip: "mark done" },
  { id: "star", group: "task", label: "Star", tip: "star a task" },
  { id: "rename", group: "task", label: "Rename" },
  { id: "due", group: "task", label: "Due date", tip: "change the due date" },
  { id: "comment", group: "task", label: "Comment" },
  { id: "move", group: "task", label: "Move to another board" },
  { id: "trash", group: "task", label: "Move to trash" },
  { id: "select", group: "lists", label: "Select mode", tip: "select tasks" },
  { id: "pick", group: "lists", label: "Select task" },
  { id: "link", group: "lists", label: "Link tasks" },
  { id: "links", group: "lists", label: "Show links" },
  { id: "view", group: "lists", label: "Switch view" },
  { id: "tlToday", group: "timeline", label: "Go to today" },
  { id: "tlDays", group: "timeline", label: "Show days" },
  { id: "tlWeeks", group: "timeline", label: "Show weeks" },
  { id: "tlMonths", group: "timeline", label: "Show months" },
];
export const actionOf = (id: ShortcutId): Action => ACTIONS.find((a) => a.id === id) as Action;

/** These never change, and work with single keys off. */
export const FIXED: readonly { group: ShortcutGroup; label: string; key: string }[] = [
  { group: "any", label: "Search, even while typing", key: "Mod+K" },
  { group: "any", label: "Close or cancel", key: "Esc" },
  { group: "task", label: "Move up or down", key: "↑ ↓" },
  { group: "task", label: "Open", key: "Enter" },
  { group: "timeline", label: "Move a task by a day", key: "← →" },
  { group: "timeline", label: "Change the due date", key: "Shift ← →" },
  { group: "timeline", label: "Change the start", key: "Alt ← →" },
];

// ------------------------------------------------------------------ changing a key

/** Only what differs from the defaults is saved. */
const changesOf = (keys: KeyMap): Shortcuts["keys"] => Object.fromEntries(IDS.filter((id) => keys[id] !== DEFAULT_KEYS[id]).map((id) => [id, keys[id]]));

export const changedCount = (keys: KeyMap) => IDS.filter((id) => isChanged(keys, id)).length;
export const withKey = (s: Shortcuts, id: ShortcutId, combo: string | null): Shortcuts => ({ ...s, keys: changesOf({ ...keysOf(s), [id]: combo }) });
/** `id` gets the key of `other`, which gets the old one of `id` (Trash none, when it would be next to D or F). */
export function swapped(s: Shortcuts, id: ShortcutId, other: ShortcutId): Shortcuts {
  const keys = keysOf(s);
  const back = keys[id];
  return { ...s, keys: changesOf({ ...keys, [id]: keys[other], [other]: back && nearDone(other, back) ? null : back }) };
}

/** Browser and editing keys, with Ctrl or ⌘ (and Shift). Ctrl K is Search. */
const BROWSER = /^Mod\+(?:Shift\+)?(?:[ACFLNPQRSTVWXYZ\d+=\-_]|Delete)$/;
const MENUS = /^Alt\+[DEF]$/;
/** Neighbours of D and F (and the two themselves): a slip must not delete a task. */
const nearDone = (id: ShortcutId, combo: string) => id === "trash" && /^(?:Shift\+)?[DFSERXCTGV]$/.test(combo);

export type Check = { ok: true } | { ok: false; why: string; clash?: ShortcutId };

export function checkKey(s: Shortcuts, id: ShortcutId, combo: string, mac = false): Check {
  const shown = showKey(combo, mac);
  if (/^Mod\+(Shift\+)?K$/.test(combo)) return { ok: false, why: `${shown} always opens Search. Pick another key.` };
  if (BROWSER.test(combo) || MENUS.test(combo)) return { ok: false, why: `${shown} belongs to the browser. Pick another key.` };
  if (!new RegExp(contract.shortcuts.keyPattern).test(combo)) return { ok: false, why: `${shown} can’t be a shortcut. Pick another key.` };
  if (!s.single && isSingle(combo)) return { ok: false, why: `Single keys are off. Add ${showKey("Mod", mac)} or ${showKey("Alt", mac)}.` };
  if (nearDone(id, combo)) return { ok: false, why: `${shown} is too close to Mark done and Star. Pick another key.` };
  const keys = keysOf(s);
  const clash = IDS.find((x) => x !== id && keys[x] === combo);
  return clash ? { ok: false, why: `${shown} is already ${actionOf(clash).label}.`, clash } : { ok: true };
}

/** Keys that can't be picked whatever is held with them: what to say, or null for a modifier on its own. */
export function refusedKey(e: KeyPress): string | null {
  if (/^(Control|Shift|Alt|AltGraph|Meta|OS|CapsLock|Fn|Dead|Process|Unidentified|NumLock)$/.test(e.key)) return null;
  const name = e.key === " " ? "Space" : e.key.replace(/^Arrow/, "Arrow ").toLowerCase().replace(/^./, (c) => c.toUpperCase());
  if (/^F\d+$/.test(e.key)) return `${e.key} belongs to the browser. Pick another key.`;
  return `${name} has its own job. Pick another key.`;
}

/** "done" finds by its name or its key. */
export function findActions(q: string, keys: KeyMap, mac = false): readonly Action[] {
  const want = q.trim().toLowerCase();
  if (!want) return ACTIONS;
  return ACTIONS.filter((a) => a.label.toLowerCase().includes(want) || (!!keys[a.id] && showKey(keys[a.id] as string, mac).toLowerCase() === want));
}

export const SHORTCUT_COPY = {
  title: "Shortcuts",
  find: "Find a shortcut",
  none: "Nothing matches.",
  sheetNote: "Your keys. Single keys off while you type.",
  sheetOff: "Single keys are off. Combos still work.",
  change: "Change keys in Settings",
  noKey: "No key",
  addKey: "Add key",
  listening: "Press a key…",
  phone: "Shortcuts work when a keyboard is connected. Connect one to change keys.",
  saveFailed: "The shortcut couldn’t be saved",
  resetAsk: "Reset all shortcuts?",
  resetBody: (n: number) => `${n} changed ${n === 1 ? "key goes" : "keys go"} back to the ${n === 1 ? "default" : "defaults"}.`,
} as const;
