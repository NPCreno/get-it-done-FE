"use client";
import type { ToastAction, ToastController } from "@/hooks/toastController";
import { isUserFacing } from "@/lib/apiClient";
import { useRestoreTrash } from "@/lib/query/trash";
import { settled } from "@/lib/query/unwrap";

/**
 * FEAT-21: the Undo on a delete's toast. It restores the trash entry the delete answered with; no entry (an
 * older backend, /demo) means no Undo, so `undoAction(null)` is undefined.
 */
export function useTrashUndo(toast: ToastController) {
  const restore = useRestoreTrash();
  const undo = async (trashId: string) => {
    const r = await settled(restore.mutateAsync(trashId));
    if (r.ok) toast.success("Restored", "It's back where it was.");
    else if (isUserFacing(r.failure)) toast.failure(r.failure);
  };
  const undoAction = (trashId: string | null): ToastAction | undefined =>
    trashId ? { label: "Undo", onAction: () => void undo(trashId) } : undefined;
  return { undo, undoAction };
}
