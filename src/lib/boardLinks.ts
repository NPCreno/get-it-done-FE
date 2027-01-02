import { useSyncExternalStore } from "react";

/** FEAT-32: "Show links" on the boards, kept on this device. Nothing saved: on up to 20 links. */
const KEY = "boards.links";
export const LINES_MAX = 20;
const listeners = new Set<() => void>();
let memory: string | null = null;
const read = (): string | null => {
  try {
    return localStorage.getItem(KEY) ?? memory;
  } catch {
    return memory;
  }
};
export function setShowLinks(on: boolean): void {
  memory = on ? "on" : "off";
  try {
    localStorage.setItem(KEY, memory);
  } catch {
    // Kept for this visit.
  }
  listeners.forEach((l) => l());
}
export function useShowLinks(count: number): boolean {
  const saved = useSyncExternalStore(
    (cb) => {
      listeners.add(cb);
      return () => void listeners.delete(cb);
    },
    read,
    () => null
  );
  return saved ? saved === "on" : count <= LINES_MAX;
}
