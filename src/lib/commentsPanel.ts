import { useSyncExternalStore } from "react";

/** FEAT-29: which task's comments are open. One panel for the app, on the page it was opened from. */

export interface CommentsTarget {
  taskId: string;
  /** Shown while the panel loads. */
  title?: string;
  /** Scroll to this one and mark it. */
  commentId?: string;
  /** "Open task"; without it, the task's row on the page or its link. */
  openTask?: () => void;
}

export interface OpenComments extends CommentsTarget {
  /** The page it belongs to: on another page it is closed. */
  path: string;
  /** Changes on every open, so opening the same task again scrolls and focuses again. */
  n: number;
}

let open: OpenComments | null = null;
let opener: HTMLElement | null = null;
let count = 0;
const listeners = new Set<() => void>();

const set = (next: OpenComments | null) => {
  open = next;
  listeners.forEach((l) => l());
};

export function openComments(t: CommentsTarget): void {
  const el = document.activeElement as HTMLElement | null;
  // Moving to another task from inside the panel keeps the place the panel was opened from.
  if (el && el !== document.body && !el.closest("[data-comments-panel]")) opener = el;
  set({ ...t, path: window.location.pathname, n: ++count });
}

/** Closes it and puts the focus back where it was opened from (or on that task's row). */
export function closeComments(): void {
  const was = open;
  if (!was) return;
  set(null);
  const back = opener;
  opener = null;
  // After the panel has left the page.
  window.setTimeout(() => {
    if (back?.isConnected) back.focus();
    else rowOf(was.taskId)?.querySelector<HTMLElement>("button, a, [tabindex='0']")?.focus();
  }, 0);
}

export function useCommentsPanel(): OpenComments | null {
  return useSyncExternalStore(
    (cb) => {
      listeners.add(cb);
      return () => listeners.delete(cb);
    },
    () => open,
    () => null
  );
}

const ROWS = "[data-task-id], [data-line]";
const idOf = (el: HTMLElement) => el.dataset.taskId ?? el.dataset.line ?? "";

/** The task's row on the page (a list row, a board card or a table line). */
export function rowOf(taskId: string): HTMLElement | null {
  return [...document.querySelectorAll<HTMLElement>(ROWS)].find((el) => idOf(el) === taskId && !el.closest("[data-comments-panel]")) ?? null;
}

/** J and K: the task after or before this one on the page. */
export function neighbourTask(taskId: string, by: 1 | -1): string | null {
  const ids = [...new Set([...document.querySelectorAll<HTMLElement>(ROWS)].filter((el) => el.offsetParent !== null).map(idOf))].filter(Boolean);
  const at = ids.indexOf(taskId);
  return at < 0 ? null : (ids[at + by] ?? null);
}
