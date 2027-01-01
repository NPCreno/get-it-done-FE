import type { DescriptionEditing } from "./notificationStream";

/**
 * FEAT-30: who else is editing a task's description now, as the live stream says it. An editor is heard again every
 * 20 s while they write; not heard for 40 s, they are gone.
 */
export const EDITING_AGAIN_MS = 20_000;
export const EDITING_GONE_MS = 40_000;

const people = new Map<string, { username: string; timer: ReturnType<typeof setTimeout> }>();
const listeners = new Set<() => void>();
const tell = () => listeners.forEach((l) => l());

function leave(taskId: string): void {
  const p = people.get(taskId);
  if (!p) return;
  clearTimeout(p.timer);
  people.delete(taskId);
  tell();
}

export function heardEditing({ task_id, username, editing }: DescriptionEditing): void {
  const now = people.get(task_id);
  if (!editing) {
    if (now?.username === username) leave(task_id);
    return;
  }
  if (now) clearTimeout(now.timer);
  people.set(task_id, { username, timer: setTimeout(() => leave(task_id), EDITING_GONE_MS) });
  if (now?.username !== username) tell();
}

export const editorOf = (taskId: string): string | null => people.get(taskId)?.username ?? null;

export function onEditorChange(listener: () => void): () => void {
  listeners.add(listener);
  return () => void listeners.delete(listener);
}
