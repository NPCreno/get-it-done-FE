/**
 * R3: a toast that survives one client-side navigation. The project page sets it before it leaves for the
 * list (a deleted or left project), and the list shows it once. Memory only: a full reload drops it.
 */
export interface FlashToast {
  title: string;
  description?: string;
  /** FEAT-21: a project delete's trash entry; the list's toast offers Undo (= restore). */
  undoTrashId?: string | null;
}

let pending: FlashToast | null = null;

export function setFlashToast(toast: FlashToast): void {
  pending = toast;
}

/** Returns the pending toast once, then nothing. */
export function takeFlashToast(): FlashToast | null {
  const t = pending;
  pending = null;
  return t;
}
