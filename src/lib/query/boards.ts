"use client";
import { useMemo } from "react";
import { useMutation, useQueries, useQuery, useQueryClient } from "@tanstack/react-query";
import type { QueryClient, QueryKey, UseMutationOptions } from "@tanstack/react-query";
import { moveTask } from "@/app/api/taskRequests";
import { putBoardFilters } from "@/app/api/projectsRequests";
import type { BoardFilters, MovedTask, ProjectTask } from "@/app/contracts/responses";

import { moveInLists, type MoveSlot } from "@/lib/boards";
import { boardMoveInvalidations, gatedInvalidate } from "./invalidation";
import { qk } from "./keys";
import { useSessionUserId } from "./queries";
import { boardFiltersSpec, projectTasksSpec } from "./specs";
import { must, type ApiError } from "./unwrap";
import { ALL_TIME_WINDOW } from "./window";

/** FEAT-15 boards: the query layer (tasks of many boards, saved filters, moves). */

export const BOARD_MOVE_KEY = ["boardMove"] as const;
export const BOARD_FILTERS_KEY = ["boardFilters"] as const;

/** Every board's tasks over all dates: the same queries (and cache) as the project page. */
export function useBoardTasks(projectIds: readonly string[]) {
  const id = useSessionUserId();
  return useQueries({
    queries: projectIds.map((projectId) => ({
      ...projectTasksSpec(id ?? "", projectId, ALL_TIME_WINDOW),
      enabled: !!id,
    })),
  });
}

/** My saved filters and sort for one board. */
export function useBoardFilters(projectId: string) {
  const id = useSessionUserId();
  return useQuery({ ...boardFiltersSpec(id ?? "", projectId), enabled: !!id && !!projectId, staleTime: 5 * 60_000 });
}

/** My saved filters and sort for many boards at once (the Boards view). */
export function useAllBoardFilters(projectIds: readonly string[]) {
  const id = useSessionUserId();
  return useQueries({
    queries: projectIds.map((projectId) => ({
      ...boardFiltersSpec(id ?? "", projectId),
      enabled: !!id && !!projectId,
      staleTime: 5 * 60_000,
    })),
  });
}

export interface SaveBoardFiltersVars {
  projectId: string;
  value: BoardFilters;
}

/**
 * Save a board's filters: the cache changes at once (the board redraws), the server's answer replaces it,
 * and a failure puts the last saved value back. The last save of a burst wins (one scope per board).
 */
export function saveBoardFiltersOptions(
  qc: QueryClient,
  userId: string
): UseMutationOptions<BoardFilters, ApiError, SaveBoardFiltersVars, { previous: BoardFilters | undefined }> {
  return {
    mutationKey: BOARD_FILTERS_KEY,
    mutationFn: async ({ projectId, value }) => must(await putBoardFilters(projectId, value)).data,
    onMutate: async ({ projectId, value }) => {
      const key = qk.boardFilters(userId, projectId);
      await qc.cancelQueries({ queryKey: key });
      const previous = qc.getQueryData<BoardFilters>(key);
      qc.setQueryData(key, value);
      return { previous };
    },
    onError: (_e, { projectId }, ctx) => {
      if (ctx?.previous) qc.setQueryData(qk.boardFilters(userId, projectId), ctx.previous);
      else void qc.invalidateQueries({ queryKey: qk.boardFilters(userId, projectId) });
    },
    onSuccess: (data, { projectId }) => {
      // Only the newest save of a burst writes back, so an older answer never undoes a newer click.
      if (qc.isMutating({ mutationKey: BOARD_FILTERS_KEY }) <= 1) qc.setQueryData(qk.boardFilters(userId, projectId), data);
    },
  };
}

export function useSaveBoardFilters() {
  const qc = useQueryClient();
  const userId = useSessionUserId() ?? "";
  return useMutation(saveBoardFiltersOptions(qc, userId));
}

export interface MoveTaskVars {
  task: ProjectTask;
  toProjectId: string;
  slot: MoveSlot;
}

type Snapshot = [QueryKey, ProjectTask[] | undefined][];

/**
 * Move a card. Optimistic: every cached list of the source board loses it and every cached list of the
 * target board gets it at the slot (a move to another board clears the assignee, as the server does).
 * A failure puts the lists back; settling refetches both boards. One move per task at a time.
 */
export function moveTaskOptions(
  qc: QueryClient,
  userId: string
): UseMutationOptions<MovedTask, ApiError, MoveTaskVars, { snapshot: Snapshot }> {
  return {
    mutationKey: BOARD_MOVE_KEY,
    mutationFn: async ({ task, toProjectId, slot }) =>
      must(await moveTask(task.task_id, { projectId: toProjectId, ...slot })).data,
    onMutate: async ({ task, toProjectId, slot }) => {
      const from = qk.projectTasksOf(userId, task.project_id);
      const to = qk.projectTasksOf(userId, toProjectId);
      await Promise.all([qc.cancelQueries({ queryKey: from }), qc.cancelQueries({ queryKey: to })]);
      const snapshot: Snapshot = [
        ...qc.getQueriesData<ProjectTask[]>({ queryKey: from }),
        ...(toProjectId === task.project_id ? [] : qc.getQueriesData<ProjectTask[]>({ queryKey: to })),
      ];
      if (toProjectId === task.project_id) {
        qc.setQueriesData<ProjectTask[]>({ queryKey: from }, (list) => (list ? moveInLists(list, list, task, slot).to : list));
      } else {
        const landed: ProjectTask = { ...task, project_id: toProjectId, assignee_id: null, assignee_username: null };
        qc.setQueriesData<ProjectTask[]>({ queryKey: from }, (list) => list?.filter((t) => t.task_id !== task.task_id));
        qc.setQueriesData<ProjectTask[]>({ queryKey: to }, (list) => (list ? moveInLists(list, list, landed, slot).to : list));
      }
      return { snapshot };
    },
    onError: (_e, _v, ctx) => {
      for (const [key, data] of ctx?.snapshot ?? []) qc.setQueryData(key, data);
    },
    onSettled: (_d, _e, { task, toProjectId }) =>
      gatedInvalidate(qc, BOARD_MOVE_KEY, boardMoveInvalidations(userId, task.project_id, toProjectId)),
  };
}

export function useMoveTask() {
  const qc = useQueryClient();
  const userId = useSessionUserId() ?? "";
  const options = useMemo(() => moveTaskOptions(qc, userId), [qc, userId]);
  return useMutation(options);
}
