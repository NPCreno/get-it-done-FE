import { SUBTASK_MESSAGES } from "@/app/schemas/createSubTaskSchema";

/** SUB-01: the words and rules of the subtask list (Today rows), kept pure for tests. */
export const SUBTASK_COPY = {
  add: "Add subtask",
  addPlaceholder: "Subtask, then Enter",
  addHint: "Enter adds the next one. Esc to finish.",
  titleMax: "Use 100 characters at most.",
} as const;

export const SUBTASK_TITLE_MAX = 100;

export interface SubtaskLike {
  status: string;
}

/** "2/5" plus the words a screen reader hears. Null when there are none. */
export function subtaskProgress(subs: readonly SubtaskLike[] | null | undefined) {
  const total = subs?.length ?? 0;
  if (!total) return null;
  const done = subs!.filter((s) => s.status === "Complete").length;
  return { done, total, text: `${done}/${total}`, words: `${done} of ${total} subtasks done`, allDone: done === total };
}

/** The same rules as the BE (trimmed, 2 to 100). Null means fine. */
export function subtaskTitleError(raw: string): string | null {
  const t = raw.trim();
  if (!t) return SUBTASK_MESSAGES.titleRequired;
  if (t.length < 2) return SUBTASK_MESSAGES.titleMin;
  if (t.length > SUBTASK_TITLE_MAX) return SUBTASK_COPY.titleMax;
  return null;
}

/** A rename is sent only when the trimmed title changed and is valid. */
export function renameToSend(before: string, raw: string): string | null {
  const t = raw.trim();
  if (t === before.trim() || subtaskTitleError(t)) return null;
  return t;
}
