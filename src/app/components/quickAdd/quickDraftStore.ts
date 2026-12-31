import { DRAFT_MS } from "@/lib/quickAdd";
import type { SmartState } from "./useSmartText";

/** FEAT-24: what was typed in a closed pop-up, kept for 10 minutes. In memory only: a reload forgets it. */
export interface QuickDraftText {
  userId: string;
  state: SmartState;
  /** From the full form; there is no field for it in the pop-up. */
  description: string;
  at: number;
}

let draft: QuickDraftText | null = null;

export function readDraft(userId: string, now = Date.now()): QuickDraftText | null {
  if (draft && (draft.userId !== userId || now - draft.at >= DRAFT_MS)) draft = null;
  return draft;
}

export function saveDraft(next: Omit<QuickDraftText, "at">, now = Date.now()): void {
  draft = next.state.text.trim() || next.description.trim() ? { ...next, at: now } : null;
}

/** With `text`, only when that is still what's kept (the task it held was added meanwhile). */
export function clearDraft(text?: string): void {
  if (text === undefined || draft?.state.text === text) draft = null;
}
