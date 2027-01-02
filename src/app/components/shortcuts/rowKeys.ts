import type { KeyboardEvent } from "react";
import { openComments } from "@/lib/commentsPanel";
import { openLinkPicker } from "@/lib/linksPanel";
import { askTask, claim, isCovered, keysNow, pressed, type DeskTask } from "@/lib/shortcutStore";
import type { ShortcutId } from "@/lib/shortcuts";
import { canDeleteTask } from "@/app/components/tasks/assignee";

const ROW = "[data-task-id]";
/** How long a row that was ticked or deleted may take to go. */
const GONE_MS = 7_000;

/** The row above or below this one: in a column of a board, the next card of that column. */
export function rowBeside(row: HTMLElement, by: 1 | -1): HTMLElement | null {
  const at = row.getBoundingClientRect();
  const middle = at.left + at.width / 2;
  let best: HTMLElement | null = null;
  let near = Infinity;
  for (const el of document.querySelectorAll<HTMLElement>(ROW)) {
    if (el === row) continue;
    const r = el.getBoundingClientRect();
    const gap = (r.top - at.top) * by;
    if (r.height && gap > 0 && gap < near && r.left <= middle && r.right >= middle) {
      best = el;
      near = gap;
    }
  }
  return best;
}
/** On Today the keys are heard by the line inside the row, without its subtasks. */
export function focusRow(el: HTMLElement | null): void {
  const to = el?.querySelector<HTMLElement>("[data-row-focus]") ?? el;
  if (!to) return;
  if (!to.hasAttribute("tabindex")) to.tabIndex = -1;
  to.focus();
}

/** The row is about to leave the list: the next one gets the focus it had, unless something else took it. */
function thenNext(row: HTMLElement): void {
  const next = rowBeside(row, 1) ?? rowBeside(row, -1);
  const until = Date.now() + GONE_MS;
  const look = () => {
    const at = document.activeElement;
    if (at && at !== document.body && !row.contains(at)) return;
    if (!row.isConnected && (!at || at === document.body)) {
      // Another row may have gone with it, or been drawn again under the same id.
      const again = next && (next.isConnected ? next : document.querySelector<HTMLElement>(`[data-task-id="${CSS.escape(next.dataset.taskId ?? "")}"]`));
      focusRow(again || null);
    } else if (Date.now() < until) setTimeout(look, 150);
  };
  setTimeout(look, 150);
}

/** The keys every list has for a task, wherever it is drawn. False when this one isn't done here. */
export function runTaskKey(id: ShortcutId, task: DeskTask, sharing: boolean): boolean {
  if (id === "comment" && sharing) openComments({ taskId: task.task_id, title: task.title });
  else if (id === "link" && sharing) openLinkPicker([task], "after");
  else if ((id === "rename" || id === "due") && keysNow().desk) askTask(id, task);
  else if (id === "trash" && keysNow().desk && canDeleteTask(task as Parameters<typeof canDeleteTask>[0])) askTask(id, task);
  else return false;
  return true;
}

/** FEAT-34 "On a task": a key pressed anywhere on a row, except while typing or in something open over it. */
export function onRowKey(e: KeyboardEvent<HTMLElement>, task: DeskTask, { star, open, sharing }: { star: () => void; open?: () => void; sharing: boolean }): void {
  const target = e.target as HTMLElement;
  if (e.defaultPrevented || !e.currentTarget.contains(target)) return; // a menu or dialog drawn elsewhere on the page
  const row = e.currentTarget.closest<HTMLElement>(ROW) ?? e.currentTarget;
  const plain = !e.altKey && !e.ctrlKey && !e.metaKey && !e.shiftKey;
  if (plain && (e.key === "ArrowDown" || e.key === "ArrowUp")) {
    if (target.closest("input:not([type=checkbox]), textarea, select, [contenteditable=true], [role=menu]")) return;
    const to = rowBeside(row, e.key === "ArrowDown" ? 1 : -1);
    if (!to) return;
    e.preventDefault();
    focusRow(to);
    return;
  }
  if (plain && e.key === "Enter" && (target === row || target === e.currentTarget)) {
    const title = row.querySelector<HTMLElement>("[data-row-open]");
    if (!title && !open) return;
    e.preventDefault();
    if (title) title.click();
    else open?.();
    return;
  }
  const id = pressed(e.nativeEvent ?? e);
  if (!id || isCovered()) return;
  if (id === "star") {
    claim(e, id);
    star();
  } else if (id === "done") {
    const check = row.querySelector<HTMLButtonElement>(".gid-check:not(:disabled)");
    if (!check) return;
    claim(e, id);
    thenNext(row);
    check.click();
  } else if (runTaskKey(id, task, sharing)) {
    claim(e, id);
    if (id === "trash") thenNext(row);
  }
}
