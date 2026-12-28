"use client";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { QueryClient, UseMutationOptions } from "@tanstack/react-query";
import { useCallback, useSyncExternalStore } from "react";
import { setTaskStar } from "@/app/api/taskRequests";
import { applyStar, seriesOf, type StarPatch, type StarRow } from "@/lib/stars";
import { browserTimeZone } from "@/lib/whenLabel";
import { gatedInvalidate } from "./invalidation";
import { qk } from "./keys";
import { TASK_DATA_KEY } from "./mutations";
import { useSessionUserId } from "./queries";
import { starredSpec } from "./specs";
import { must, type ApiError } from "./unwrap";

/** FEAT-22 stars: the query layer ("Starred everywhere", and starring a task). */

export const STAR_KEY = ["taskStar"] as const;
const STAR_TIMEOUT_MS = 10_000;

/** Every unfinished task I starred, across projects. */
export function useStarredTasks() {
  const id = useSessionUserId();
  const tz = browserTimeZone();
  return useQuery({ ...starredSpec(id ?? "", tz), enabled: !!id });
}

type Row = StarRow & { template_id?: string | null; repeat?: { template_id: string } | null };

/**
 * Optimistic: the star changes at once in every cached task list, on every copy of a repeating task. Changes to
 * one task's star reach the server in order. A failure puts the star back only where it still shows this change.
 */
export function setTaskStarOptions(
  qc: QueryClient,
  userId: string,
  taskId: string
): UseMutationOptions<void, ApiError, StarPatch, { patch: StarPatch }> {
  const write = (patch: StarPatch) =>
    qc.setQueriesData<Row[]>({ queryKey: qk.tasks(userId) }, (list) => applyStar(list, patch));
  return {
    mutationKey: STAR_KEY,
    scope: { id: `star:${taskId}` },
    mutationFn: async (v) => {
      must(await setTaskStar(v.taskId, v.to, { timeoutMs: STAR_TIMEOUT_MS }));
    },
    onMutate: async (v) => {
      await qc.cancelQueries({ queryKey: qk.tasks(userId) });
      write(v);
      return { patch: v };
    },
    onError: (_e, v, ctx) => {
      // A newer change of this star is still on its way: it decides what shows.
      const newer = qc
        .getMutationCache()
        .findAll({ mutationKey: STAR_KEY, status: "pending" })
        .some((m) => m.state.variables !== v && (m.state.variables as StarPatch | undefined)?.taskId === v.taskId);
      if (ctx && !newer) write({ ...ctx.patch, to: !ctx.patch.to });
    },
    onSettled: () => {
      // A task change in flight refetches the same lists when it settles; refetching now would undo its
      // optimistic state for a moment.
      if (qc.isMutating({ mutationKey: TASK_DATA_KEY }) > 0) return;
      return gatedInvalidate(qc, STAR_KEY, [qk.tasks(userId)]);
    },
  };
}

export function useSetTaskStar(taskId: string) {
  const qc = useQueryClient();
  const userId = useSessionUserId() ?? "";
  return useMutation(setTaskStarOptions(qc, userId, taskId));
}

/** The task's star as the cached lists have it now (the editor holds a copy of the task from when it opened). */
export function useCachedStar(task: Row): boolean {
  const qc = useQueryClient();
  const userId = useSessionUserId() ?? "";
  const { task_id, starred } = task;
  const series = seriesOf(task);
  const read = useCallback(() => {
    for (const [, list] of qc.getQueriesData<Row[]>({ queryKey: qk.tasks(userId) })) {
      const hit = Array.isArray(list) ? list.find((t) => t.task_id === task_id || (series !== null && seriesOf(t) === series)) : undefined;
      if (hit) return !!hit.starred;
    }
    return !!starred;
  }, [qc, userId, task_id, series, starred]);
  const subscribe = useCallback((cb: () => void) => qc.getQueryCache().subscribe(cb), [qc]);
  return useSyncExternalStore(subscribe, read, read);
}
