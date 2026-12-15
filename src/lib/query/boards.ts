"use client";
import { useMemo } from "react";
import { useMutation, useQueries, useQuery, useQueryClient } from "@tanstack/react-query";
import type { QueryClient, QueryKey, UseMutationOptions } from "@tanstack/react-query";
import { moveTask } from "@/app/api/taskRequests";
import { putBoardFilters } from "@/app/api/projectsRequests";
import { SESSION_CHANGED_MESSAGE } from "@/lib/apiClient";
import { signedInUserId } from "@/lib/sessionUser";
import type { BoardFilters, MovedTask, ProjectTask } from "@/app/contracts/responses";

import { moveInLists, type MoveSlot } from "@/lib/boards";
import { boardMoveInvalidations, invalidateAll } from "./invalidation";
import { qk } from "./keys";
import { useSessionUserId } from "./queries";
import { boardFiltersSpec, projectTasksSpec } from "./specs";
import { ApiError, must } from "./unwrap";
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

/**
 * A queued write only goes out for the user who made it: if the browser's session now belongs to
 * someone else (another tab signed in), it fails here and is never sent. The request layer checks the
 * token again after a session restore (`asUser`).
 */
function sameUser(userId: string): void {
  const now = signedInUserId();
  if (!userId || (now !== undefined && now !== userId))
    throw new ApiError({ ok: false, status: 403, kind: "forbidden", message: SESSION_CHANGED_MESSAGE });
}

interface FilterSaves {
  /** Edits made per board key; a save answers only if it is still the newest. */
  version: Map<string, number>;
  /** Saves of a board key not settled yet (a burst). */
  pending: Map<string, number>;
  /** The rollback value of the burst: the cache when it began, then each value the server confirmed. */
  confirmed: Map<string, BoardFilters | undefined>;
}
const filterSaves = new WeakMap<QueryClient, FilterSaves>();
function savesOf(qc: QueryClient): FilterSaves {
  let s = filterSaves.get(qc);
  if (!s) filterSaves.set(qc, (s = { version: new Map(), pending: new Map(), confirmed: new Map() }));
  return s;
}

/**
 * Save a board's filters: the cache changes at once (the board redraws). Saves of one board go to the
 * server one after another, in order. Only the newest edit of a board takes the server's answer; a
 * failure of the newest edit puts back the last confirmed value of this burst of saves (the cache as it
 * was when the burst began, or a later server answer), and a failure of an older one leaves the newer
 * edit alone. Bookkeeping lasts one burst, so a refetch between bursts is what the next rollback uses.
 */
export function saveBoardFiltersOptions(
  qc: QueryClient,
  userId: string
): UseMutationOptions<BoardFilters, ApiError, SaveBoardFiltersVars, { version: number }> {
  const saves = savesOf(qc);
  const id = (projectId: string) => JSON.stringify(qk.boardFilters(userId, projectId));
  return {
    mutationKey: BOARD_FILTERS_KEY,
    mutationFn: ({ projectId, value }) =>
      inOrder(qc, `filters:${userId}:${projectId}`, async () => {
        sameUser(userId);
        return must(await putBoardFilters(projectId, value, userId)).data;
      }),
    onMutate: async ({ projectId, value }) => {
      const key = qk.boardFilters(userId, projectId);
      const k = id(projectId);
      const pending = saves.pending.get(k) ?? 0;
      // A new burst starts from what the cache holds now (a refetch since the last burst included).
      if (pending === 0) saves.confirmed.set(k, qc.getQueryData<BoardFilters>(key));
      saves.pending.set(k, pending + 1);
      const version = (saves.version.get(k) ?? 0) + 1;
      saves.version.set(k, version);
      await qc.cancelQueries({ queryKey: key });
      qc.setQueryData(key, value);
      return { version };
    },
    onSuccess: (data, { projectId }, ctx) => {
      const k = id(projectId);
      saves.confirmed.set(k, data);
      if (ctx.version === saves.version.get(k)) qc.setQueryData(qk.boardFilters(userId, projectId), data);
    },
    onError: (_e, { projectId }, ctx) => {
      const k = id(projectId);
      if (ctx && ctx.version !== saves.version.get(k)) return; // a newer edit stands
      const confirmed = saves.confirmed.get(k);
      if (confirmed) qc.setQueryData(qk.boardFilters(userId, projectId), confirmed);
      else void qc.invalidateQueries({ queryKey: qk.boardFilters(userId, projectId) });
    },
    onSettled: (_d, _e, { projectId }) => {
      const k = id(projectId);
      const left = (saves.pending.get(k) ?? 1) - 1;
      if (left > 0) {
        saves.pending.set(k, left);
        return;
      }
      saves.pending.delete(k);
      saves.confirmed.delete(k);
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

/** One cached list a move changed: where the card sat before (its neighbours then), or nowhere. */
interface Placed {
  key: QueryKey;
  /** The card was in this list before the move (a source list). */
  wasHere: boolean;
  /** Index and neighbours before the move, to put the card back among the same cards. */
  before: number;
  prevId: string | null;
  nextId: string | null;
}

interface MoveBook {
  /** Moves of each card made so far; a failed move undoes only if it is still the card's newest. */
  generation: Map<string, number>;
  /** Moves not settled yet (counted here, not by TanStack, which also counts a refetch in progress). */
  inFlight: number;
  /** Query keys the unsettled moves touched: refetched together when none is left. */
  keys: Map<string, QueryKey>;
}
const moveBooks = new WeakMap<QueryClient, MoveBook>();
function bookOf(qc: QueryClient): MoveBook {
  let b = moveBooks.get(qc);
  if (!b) moveBooks.set(qc, (b = { generation: new Map(), inFlight: 0, keys: new Map() }));
  return b;
}

const indexOf = (list: readonly ProjectTask[] | undefined, id: string) =>
  list ? list.findIndex((t) => t.task_id === id) : -1;

/** Puts `card` back among the cards it sat between (by id), else at its old index. */
function reinsert(list: ProjectTask[], card: ProjectTask, p: Placed): ProjectTask[] {
  const at =
    p.prevId !== null && indexOf(list, p.prevId) >= 0
      ? indexOf(list, p.prevId) + 1
      : p.nextId !== null && indexOf(list, p.nextId) >= 0
        ? indexOf(list, p.nextId)
        : Math.min(p.before, list.length);
  return [...list.slice(0, at), card, ...list.slice(at)];
}

/**
 * Move a card. Optimistic for that card only: it leaves the source board's cached lists and lands in
 * the target board's at the slot (a move to another board clears the assignee, as the server does).
 * Moves of one card reach the server in order. A failure takes back only that card, and only if no
 * newer move of the same card was made since: it comes out of every list this move put it in and goes
 * back between the cards it sat between, as it is now (a tick since the move is kept). When no move is
 * left unsettled, every board and list any of them touched is refetched.
 */
export function moveTaskOptions(
  qc: QueryClient,
  userId: string
): UseMutationOptions<MovedTask, ApiError, MoveTaskVars, { placed: Placed[]; generation: number }> {
  const book = bookOf(qc);
  return {
    mutationKey: BOARD_MOVE_KEY,
    mutationFn: ({ task, toProjectId, slot }) =>
      inOrder(qc, `move:${userId}:${task.task_id}`, async () => {
        sameUser(userId);
        return must(await moveTask(task.task_id, { projectId: toProjectId, ...slot }, userId)).data;
      }),
    onMutate: async ({ task, toProjectId, slot }) => {
      const id = task.task_id;
      book.inFlight += 1;
      const generation = (book.generation.get(id) ?? 0) + 1;
      book.generation.set(id, generation);
      const same = toProjectId === task.project_id;
      const from = qk.projectTasksOf(userId, task.project_id);
      const to = qk.projectTasksOf(userId, toProjectId);
      await Promise.all([qc.cancelQueries({ queryKey: from }), qc.cancelQueries({ queryKey: to })]);
      const placed: Placed[] = [];
      const write = (filter: QueryKey, next: (list: ProjectTask[]) => ProjectTask[]) => {
        for (const [key, list] of qc.getQueriesData<ProjectTask[]>({ queryKey: filter })) {
          if (!list) continue;
          const i = indexOf(list, id);
          placed.push({
            key,
            wasHere: i >= 0,
            before: i,
            prevId: i > 0 ? list[i - 1].task_id : null,
            nextId: i >= 0 && i < list.length - 1 ? list[i + 1].task_id : null,
          });
          qc.setQueryData(key, next(list));
        }
      };
      if (same) {
        write(from, (list) => moveInLists(list, list, list[indexOf(list, id)] ?? task, slot).to);
      } else {
        const landed: ProjectTask = { ...task, project_id: toProjectId, assignee_id: null, assignee_username: null };
        write(from, (list) => list.filter((t) => t.task_id !== id));
        write(to, (list) => moveInLists(list, list, landed, slot).to);
      }
      return { placed, generation };
    },
    onError: (_e, { task }, ctx) => {
      if (!ctx) return;
      const id = task.task_id;
      if (book.generation.get(id) !== ctx.generation) return; // a newer move of this card owns it
      // The card as it is now (a tick since the move is kept), with its old board and assignee.
      let now: ProjectTask | undefined;
      for (const { key } of ctx.placed) now ??= qc.getQueryData<ProjectTask[]>(key)?.find((t) => t.task_id === id);
      const back: ProjectTask = {
        ...(now ?? task),
        project_id: task.project_id,
        assignee_id: task.assignee_id,
        assignee_username: task.assignee_username,
      };
      for (const p of ctx.placed) {
        qc.setQueryData<ProjectTask[]>(p.key, (list) => {
          if (!list) return list;
          const rest = list.filter((t) => t.task_id !== id);
          return p.wasHere ? reinsert(rest, back, p) : rest;
        });
      }
    },
    onSettled: (_d, _e, { task, toProjectId }) => {
      // Synchronously, before any refetch is awaited: this move no longer counts as in flight.
      book.inFlight = Math.max(0, book.inFlight - 1);
      for (const k of boardMoveInvalidations(userId, task.project_id, toProjectId)) book.keys.set(JSON.stringify(k), k);
      if (book.inFlight > 0) return;
      const all = [...book.keys.values()];
      book.keys.clear();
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
