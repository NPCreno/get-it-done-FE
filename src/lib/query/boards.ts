"use client";
import { useMemo } from "react";
import { useMutation, useQueries, useQuery, useQueryClient } from "@tanstack/react-query";
import type { QueryClient, QueryKey, UseMutationOptions } from "@tanstack/react-query";
import { moveTask } from "@/app/api/taskRequests";
import { putBoardFilters } from "@/app/api/projectsRequests";
import type { BoardFilters, MovedTask, ProjectTask } from "@/app/contracts/responses";

import { moveInLists, type MoveSlot } from "@/lib/boards";
import { boardMoveInvalidations, invalidateAll } from "./invalidation";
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
 * Per query client: a promise chain per key, so saves of one board (or moves of one card) reach the
 * server in the order they were made. A failure in the chain doesn't stop the next one.
 */
const chains = new WeakMap<QueryClient, Map<string, Promise<unknown>>>();
function inOrder<T>(qc: QueryClient, key: string, fn: () => Promise<T>): Promise<T> {
  const map = chains.get(qc) ?? new Map<string, Promise<unknown>>();
  chains.set(qc, map);
  const run = (map.get(key) ?? Promise.resolve()).catch(() => undefined).then(fn);
  map.set(key, run);
  void run.finally(() => {
    if (map.get(key) === run) map.delete(key);
  }).catch(() => undefined);
  return run;
}

interface FilterSaves {
  /** Edits made per board; a save answers only if it is still the newest. */
  version: Map<string, number>;
  /** The last value the server confirmed, per board. */
  confirmed: Map<string, BoardFilters>;
}
const filterSaves = new WeakMap<QueryClient, FilterSaves>();
function savesOf(qc: QueryClient): FilterSaves {
  let s = filterSaves.get(qc);
  if (!s) filterSaves.set(qc, (s = { version: new Map(), confirmed: new Map() }));
  return s;
}

/**
 * Save a board's filters: the cache changes at once (the board redraws). Saves of one board go to the
 * server one after another, in order. Only the newest edit of a board takes the server's answer; a
 * failure of the newest edit puts back the last value the server confirmed, and a failure of an older
 * one leaves the newer edit alone. Other boards never affect each other.
 */
export function saveBoardFiltersOptions(
  qc: QueryClient,
  userId: string
): UseMutationOptions<BoardFilters, ApiError, SaveBoardFiltersVars, { version: number }> {
  const saves = savesOf(qc);
  return {
    mutationKey: BOARD_FILTERS_KEY,
    mutationFn: ({ projectId, value }) =>
      inOrder(qc, `filters:${userId}:${projectId}`, async () => must(await putBoardFilters(projectId, value)).data),
    onMutate: async ({ projectId, value }) => {
      const key = qk.boardFilters(userId, projectId);
      await qc.cancelQueries({ queryKey: key });
      const current = qc.getQueryData<BoardFilters>(key);
      if (current && !saves.confirmed.has(projectId)) saves.confirmed.set(projectId, current);
      const version = (saves.version.get(projectId) ?? 0) + 1;
      saves.version.set(projectId, version);
      qc.setQueryData(key, value);
      return { version };
    },
    onSuccess: (data, { projectId }, ctx) => {
      saves.confirmed.set(projectId, data);
      if (ctx.version === saves.version.get(projectId)) qc.setQueryData(qk.boardFilters(userId, projectId), data);
    },
    onError: (_e, { projectId }, ctx) => {
      if (ctx && ctx.version !== saves.version.get(projectId)) return; // a newer edit stands
      const confirmed = saves.confirmed.get(projectId);
      if (confirmed) qc.setQueryData(qk.boardFilters(userId, projectId), confirmed);
      else void qc.invalidateQueries({ queryKey: qk.boardFilters(userId, projectId) });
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

/** Where the move put the card in one cached list (-1: not there), and where it was before. */
interface Placed {
  key: QueryKey;
  before: number;
  after: number;
}

/** Query keys the moves in flight touch, per client: refetched together when the last move settles. */
const pendingMoveKeys = new WeakMap<QueryClient, Map<string, QueryKey>>();

const indexOf = (list: readonly ProjectTask[] | undefined, id: string) =>
  list ? list.findIndex((t) => t.task_id === id) : -1;

/**
 * Move a card. Optimistic for that card only: it leaves the source board's cached lists and lands in
 * the target board's at the slot (a move to another board clears the assignee, as the server does).
 * Moves of one card reach the server in order. A failure takes back only that card, and only where
 * it still sits where this move put it (another move or tick since then is kept). When the last move
 * in flight settles, every board and list any of them touched is refetched.
 */
export function moveTaskOptions(
  qc: QueryClient,
  userId: string
): UseMutationOptions<MovedTask, ApiError, MoveTaskVars, { placed: Placed[] }> {
  return {
    mutationKey: BOARD_MOVE_KEY,
    mutationFn: ({ task, toProjectId, slot }) =>
      inOrder(qc, `move:${userId}:${task.task_id}`, async () =>
        must(await moveTask(task.task_id, { projectId: toProjectId, ...slot })).data
      ),
    onMutate: async ({ task, toProjectId, slot }) => {
      const id = task.task_id;
      const same = toProjectId === task.project_id;
      const from = qk.projectTasksOf(userId, task.project_id);
      const to = qk.projectTasksOf(userId, toProjectId);
      await Promise.all([qc.cancelQueries({ queryKey: from }), qc.cancelQueries({ queryKey: to })]);
      const placed: Placed[] = [];
      const write = (filter: QueryKey, next: (list: ProjectTask[]) => ProjectTask[]) => {
        for (const [key, list] of qc.getQueriesData<ProjectTask[]>({ queryKey: filter })) {
          if (!list) continue;
          const after = next(list);
          placed.push({ key, before: indexOf(list, id), after: indexOf(after, id) });
          qc.setQueryData(key, after);
        }
      };
      if (same) {
        write(from, (list) => moveInLists(list, list, list[indexOf(list, id)] ?? task, slot).to);
      } else {
        const landed: ProjectTask = { ...task, project_id: toProjectId, assignee_id: null, assignee_username: null };
        write(from, (list) => list.filter((t) => t.task_id !== id));
        write(to, (list) => moveInLists(list, list, landed, slot).to);
      }
      return { placed };
    },
    onError: (_e, { task }, ctx) => {
      const id = task.task_id;
      // The card as it is now (a tick since the move is kept), with its old board and assignee.
      let now: ProjectTask | undefined;
      for (const { key } of ctx?.placed ?? []) now ??= qc.getQueryData<ProjectTask[]>(key)?.find((t) => t.task_id === id);
      const back: ProjectTask = { ...(now ?? task), project_id: task.project_id, assignee_id: task.assignee_id, assignee_username: task.assignee_username };
      for (const { key, before, after } of ctx?.placed ?? []) {
        qc.setQueryData<ProjectTask[]>(key, (list) => {
          if (!list || indexOf(list, id) !== after) return list; // something newer moved it
          const rest = list.filter((t) => t.task_id !== id);
          if (before < 0) return rest;
          return [...rest.slice(0, before), back, ...rest.slice(before)];
        });
      }
    },
    onSettled: (_d, _e, { task, toProjectId }) => {
      const keys = pendingMoveKeys.get(qc) ?? new Map<string, QueryKey>();
      pendingMoveKeys.set(qc, keys);
      for (const k of boardMoveInvalidations(userId, task.project_id, toProjectId)) keys.set(JSON.stringify(k), k);
      if (qc.isMutating({ mutationKey: BOARD_MOVE_KEY }) > 1) return;
      const all = [...keys.values()];
      keys.clear();
      return invalidateAll(qc, all);
    },
  };
}

export function useMoveTask() {
  const qc = useQueryClient();
  const userId = useSessionUserId() ?? "";
  const options = useMemo(() => moveTaskOptions(qc, userId), [qc, userId]);
  return useMutation(options);
}
