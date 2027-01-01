/** FEAT-30: a description being written, kept on this device until it is saved. */
export interface DescriptionDraft {
  text: string;
  /** The saved text the edit started from. */
  base: string;
}
const PREFIX = "gid:desc-draft:";
const key = (userId: string, id: string) => `${PREFIX}${userId}:${id}`;

export function readDraft(userId: string, id: string): DescriptionDraft | null {
  try {
    const d = JSON.parse(window.localStorage.getItem(key(userId, id)) ?? "null") as Partial<DescriptionDraft> | null;
    return d && typeof d.text === "string" && typeof d.base === "string" ? { text: d.text, base: d.base } : null;
  } catch {
    return null;
  }
}

/** Null, or the same text as the saved one, removes it. False when this device can't keep it. */
export function writeDraft(userId: string, id: string, draft: DescriptionDraft | null): boolean {
  try {
    if (!draft || draft.text === draft.base) window.localStorage.removeItem(key(userId, id));
    else window.localStorage.setItem(key(userId, id), JSON.stringify({ text: draft.text, base: draft.base }));
    return true;
  } catch {
    return false;
  }
}
