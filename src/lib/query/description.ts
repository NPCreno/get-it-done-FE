import { useCallback, useSyncExternalStore } from "react";
import { useMutation, useQueryClient, type QueryClient } from "@tanstack/react-query";
import { saveProjectDescription } from "@/app/api/projectsRequests";
import { createSubTaskApi, deleteSubTaskApi, saveTaskDescription } from "@/app/api/taskRequests";
import type { SaveDescriptionRequest } from "@/app/contracts/requests";
import type { SavedDescription, SubTask } from "@/app/contracts/responses";
import { gatedInvalidate, invalidationsFor } from "./invalidation";
import { qk } from "./keys";
import { PROJECT_DATA_KEY, TASK_DATA_KEY } from "./mutations";
import { findTask, type TaskLike } from "./optimistic";
import { useSessionUserId } from "./queries";
import { must } from "./unwrap";

/** FEAT-30: descriptions, saved with a check against the text the edit started from. */

interface DescribedTask extends TaskLike {
  description: string;
  subInstances?: SubTask[] | null;
}

const listsOf = (qc: QueryClient, userId: string) => qc.getQueriesData<DescribedTask[]>({ queryKey: qk.tasks(userId) }).map(([, d]) => d);

/** Every list shows the text at once; the refetch after it confirms. */
function putDescription(qc: QueryClient, userId: string, taskId: string, description: string): void {
  qc.setQueriesData<DescribedTask[]>({ queryKey: qk.tasks(userId) }, (list) =>
    Array.isArray(list) && list.some((t) => t.task_id === taskId && t.description !== description)
      ? list.map((t) => (t.task_id === taskId ? { ...t, description } : t))
      : list
  );
}

export type SaveDescription = (body: SaveDescriptionRequest) => Promise<SavedDescription>;

export function useSaveTaskDescription(taskId: string): SaveDescription {
  const qc = useQueryClient();
  const userId = useSessionUserId() ?? "";
  const { mutateAsync } = useMutation({
    mutationKey: TASK_DATA_KEY,
    mutationFn: async (body: SaveDescriptionRequest) => must(await saveTaskDescription(taskId, body)).data,
    onSuccess: (d) => putDescription(qc, userId, taskId, d.description),
    // Not awaited: the field has its answer, and the lists have the text.
    onSettled: () => void gatedInvalidate(qc, TASK_DATA_KEY, invalidationsFor("description", userId)),
  });
  return mutateAsync;
}

export function useSaveProjectDescription(projectId: string): SaveDescription {
  const qc = useQueryClient();
  const userId = useSessionUserId() ?? "";
  const { mutateAsync } = useMutation({
    mutationKey: PROJECT_DATA_KEY,
    mutationFn: async (body: SaveDescriptionRequest) => must(await saveProjectDescription(projectId, body)).data,
    onSettled: () => gatedInvalidate(qc, PROJECT_DATA_KEY, invalidationsFor("project-saved", userId)),
  });
  return mutateAsync;
}

/** The task's description in the lists now (someone else may have changed it); null when no list has the task. */
export function useListedDescription(taskId: string | null): string | null {
  const qc = useQueryClient();
  const userId = useSessionUserId() ?? "";
  return useSyncExternalStore(
    useCallback((cb) => qc.getQueryCache().subscribe(cb), [qc]),
    () => (taskId ? (findTask(listsOf(qc, userId), taskId)?.description ?? null) : null),
    () => null
  );
}

export interface SubtaskDraft {
  title: string;
  done: boolean;
}
export interface SubtasksMade {
  /** Their ids, as many as were made before one failed. */
  ids: string[];
  /** All the task's subtasks now: how many are done, of how many. */
  done: number;
  total: number;
  failed: boolean;
}

/** Turns checklist lines into subtasks, one after the other so they keep their order, and takes them back. */
export function useChecklistSubtasks(taskId: string) {
  const qc = useQueryClient();
  const userId = useSessionUserId() ?? "";
  const refresh = () => void gatedInvalidate(qc, TASK_DATA_KEY, invalidationsFor("subtask-structure", userId));
  const add = useMutation({
    mutationKey: TASK_DATA_KEY,
    scope: { id: `task:${taskId}` },
    mutationFn: async (items: readonly SubtaskDraft[]): Promise<SubtasksMade> => {
      const had = findTask(listsOf(qc, userId), taskId)?.subInstances ?? [];
      const ids: string[] = [];
      for (const { title, done } of items) {
        const r = await createSubTaskApi({ task_id: taskId, title, status: done ? "Complete" : "Pending" });
        if (!r.ok) break;
        ids.push((r.data as { taskSubInstance_id: string }).taskSubInstance_id);
      }
      return {
        ids,
        done: had.filter((s) => s.status === "Complete").length + items.slice(0, ids.length).filter((i) => i.done).length,
        total: had.length + ids.length,
        failed: ids.length < items.length,
      };
    },
    onSettled: refresh,
  });
  const remove = useMutation({
    mutationKey: TASK_DATA_KEY,
    scope: { id: `task:${taskId}` },
    mutationFn: async (ids: readonly string[]) => {
      for (const id of ids) must(await deleteSubTaskApi(id));
    },
    onSettled: refresh,
  });
  return { add: add.mutateAsync, remove: remove.mutateAsync };
}
