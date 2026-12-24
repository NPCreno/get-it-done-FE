import { apiClient } from "@/lib/apiClient";
import { TrashListSchema, TrashRestoredSchema } from "../contracts/trash";
import { trashItemPath, trashPath, trashRestorePath } from "./paths";

/** FEAT-21: my trash, newest first. */
export const getTrash = (opts?: { signal?: AbortSignal }) =>
  apiClient(trashPath(), {
    schema: TrashListSchema,
    signal: opts?.signal,
    fallbackError: "Couldn't load the trash",
  });

/** FEAT-21: puts it back. 409 when its project (or repeating task) is still in the trash. */
export const restoreTrashItem = (trashId: string) =>
  apiClient(trashRestorePath(trashId), {
    method: "POST",
    schema: TrashRestoredSchema,
    fallbackError: "Couldn't restore it",
  });

/** FEAT-21: removes it for good. */
export const deleteTrashItem = (trashId: string) =>
  apiClient(trashItemPath(trashId), {
    method: "DELETE",
    fallbackError: "Couldn't delete it",
  });
