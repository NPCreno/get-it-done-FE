import { useSyncExternalStore } from "react";
import type { Shortcuts } from "@/app/contracts/shortcuts";
import type { ITask } from "@/app/interface/ITask";
import { DEFAULT_KEYS, NO_CHANGES, comboOf, isSingle, isTyping, keysOf, showKey, type KeyMap, type KeyPress, type ShortcutId } from "./shortcuts";

/**
 * FEAT-34: the signed-in person's keys, read by every key handler and every hint on the page. The host
 * (`ShortcutsHost`) fills it from the account's preferences; until then, and on /demo, the defaults apply.
 */
export interface KeysNow {
  shortcuts: Shortcuts;
  keys: KeyMap;
  mac: boolean;
  /** A keyboard is there: a mouse or trackpad, or a real key was pressed. */
  keyboard: boolean;
  /** The host is on the page: renaming, due dates and the "?" sheet can open. */
  desk: boolean;
  /** Three different keys were used: no more hints in empty lists. */
  knows: boolean;
}

const SERVER: KeysNow = { shortcuts: NO_CHANGES, keys: DEFAULT_KEYS, mac: false, keyboard: true, desk: false, knows: false };
let now: KeysNow | null = null;
let byKey = reverse(DEFAULT_KEYS);
const listeners = new Set<() => void>();

function reverse(keys: KeyMap): Map<string, ShortcutId> {
  return new Map(Object.entries(keys).flatMap(([id, k]) => (k ? [[k, id as ShortcutId] as const] : [])));
}
export function keysNow(): KeysNow {
  if (typeof window === "undefined") return SERVER;
  return (now ??= {
    ...SERVER,
    mac: /mac|iphone|ipad|ipod/i.test(navigator.platform || navigator.userAgent),
    keyboard: window.matchMedia?.("(any-pointer: fine)").matches ?? true,
  });
}
const change = (next: Partial<KeysNow>) => {
  now = { ...keysNow(), ...next };
  listeners.forEach((l) => l());
};
const subscribe = (cb: () => void) => {
  listeners.add(cb);
  return () => void listeners.delete(cb);
};

export const useKeys = (): KeysNow => useSyncExternalStore(subscribe, keysNow, () => SERVER);

export function setShortcuts(s: Shortcuts): void {
  if (JSON.stringify(s) === JSON.stringify(keysNow().shortcuts)) return;
  const keys = keysOf(s);
  byKey = reverse(keys);
  change({ shortcuts: s, keys });
}
export const setDesk = (desk: boolean) => keysNow().desk !== desk && change({ desk });
export const setKnows = (knows: boolean) => keysNow().knows !== knows && change({ knows });
export const keyboardSeen = () => !keysNow().keyboard && change({ keyboard: true });

/** The key as it is shown, or null: none, switched off, or no keyboard. */
export function keyText(id: ShortcutId, k: KeysNow = keysNow()): string | null {
  const combo = k.keys[id];
  return combo && k.keyboard && (k.shortcuts.single || !isSingle(combo)) ? showKey(combo, k.mac) : null;
}
export const useKeyText = (id: ShortcutId): string | null => keyText(id, useKeys());

// ------------------------------------------------------------------- a key press

type Press = KeyPress & { target: EventTarget | null; repeat?: boolean };

/** The action a press stands for. Null while typing, for a held key, and for single keys that are switched off. */
export function pressed(e: Press): ShortcutId | null {
  if (e.repeat || isTyping(e.target)) return null;
  const { shortcuts, mac } = keysNow();
  const combo = comboOf(e, mac);
  if (!combo || (!shortcuts.single && isSingle(combo))) return null;
  return byKey.get(combo) ?? null;
}

/** Something is open over the page: the keys belong to it. */
const OVERLAY = '[role="dialog"][data-state="open"], [role="alertdialog"][data-state="open"], [role="menu"], [role="listbox"]';
export const isCovered = () => !!document.querySelector(OVERLAY);

let onUsed: ((id: ShortcutId) => void) | null = null;
export const whenUsed = (cb: typeof onUsed) => {
  onUsed = cb;
};
/** The press did its action: nothing else gets it, and it counts as knowing that key. */
export function claim(e: { preventDefault: () => void; stopPropagation?: () => void }, id: ShortcutId): void {
  e.preventDefault();
  e.stopPropagation?.();
  onUsed?.(id);
}

// --------------------------------------------------------------- asked of the desk

export type DeskTask = Pick<ITask, "task_id" | "title"> & Partial<ITask>;
export type DeskAsk = { n: number; kind: "sheet" } | { n: number; kind: "rename" | "due" | "trash"; task: DeskTask };

let ask: DeskAsk | null = null;
let count = 0;
let awake = false;
const askListeners = new Set<() => void>();
const setAsk = (next: DeskAsk | null) => {
  ask = next;
  awake = true;
  askListeners.forEach((l) => l());
};
const subscribeAsk = (cb: () => void) => {
  askListeners.add(cb);
  return () => void askListeners.delete(cb);
};
export const openSheet = () => setAsk({ n: ++count, kind: "sheet" });
export const askTask = (kind: "rename" | "due" | "trash", task: DeskTask) => setAsk({ n: ++count, kind, task });
export const deskDone = () => setAsk(null);
export const useDeskAsk = () => useSyncExternalStore(subscribeAsk, () => ask, () => null);
export const useDeskAwake = () => useSyncExternalStore(subscribeAsk, () => awake, () => false);
