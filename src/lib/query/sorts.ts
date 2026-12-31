"use client";
import { useEffect } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { QueryClient, UseMutationOptions } from "@tanstack/react-query";
import { saveTaskSort } from "@/app/api/taskRequests";
import { ListSortSchema, type ListSort } from "@/app/contracts/responses";
import type { SaveSortRequest } from "@/app/contracts/requests";
import { withSort } from "@/lib/taskSort";
import { qk } from "./keys";
import { useSessionUserId } from "./queries";
import { sortsSpec } from "./specs";
import { must, type ApiError } from "./unwrap";

/** FEAT-23 list sorts: the query layer. One request holds the sort and manual order of every list. */

export const SORT_KEY = ["taskSort"] as const;
const SORT_TIMEOUT_MS = 10_000;

const cacheKey = (userId: string) => `gid:sorts:${userId}`;

/** What this device saw last, so a list opens in its own order instead of jumping into it. */
export function readSortCache(userId: string): ListSort[] | undefined {
  try {
    const raw = window.localStorage.getItem(cacheKey(userId));
    return raw ? ListSortSchema.array().parse(JSON.parse(raw)) : undefined;
  } catch {
    return undefined;
  }
}

function writeSortCache(userId: string, sorts: ListSort[]): void {
  try {
    window.localStorage.setItem(cacheKey(userId), JSON.stringify(sorts));
  } catch {
    /* private mode: the list sorts itself once the request answers */
  }
}

/** Every list I have sorted. Undefined until known: then no list can be reordered. */
export function useTaskSorts(): ListSort[] | undefined {
  const id = useSessionUserId();
  const { data, isPlaceholderData } = useQuery({
    ...sortsSpec(id ?? ""),
    enabled: !!id,
    staleTime: 5 * 60_000,
    placeholderData: () => (id ? readSortCache(id) : undefined),
  });
  useEffect(() => {
    if (id && data && !isPlaceholderData) writeSortCache(id, data);
  }, [id, data, isPlaceholderData]);
  return data;
}

/**
 * Optimistic: the list redraws at once. Saves of one list reach the server in order, and only the newest one's
 * outcome shows: a failure puts back what was there before it and reads the server again.
 */
export function saveSortOptions(
  qc: QueryClient,
  userId: string,
  list: string
): UseMutationOptions<ListSort, ApiError, SaveSortRequest, { before: ListSort | undefined; loaded: boolean }> {
  const key = qk.taskSorts(userId);
  const newer = (v: SaveSortRequest) =>
    qc
      .getMutationCache()
      .findAll({ mutationKey: SORT_KEY, status: "pending" })
      .some((m) => m.state.variables !== v && (m.state.variables as SaveSortRequest | undefined)?.list === list);
  return {
    mutationKey: SORT_KEY,
    scope: { id: `sort:${userId}:${list}` },
    mutationFn: async (v) => must(await saveTaskSort(v, { asUser: userId, timeoutMs: SORT_TIMEOUT_MS })).data,
    onMutate: async (v) => {
      await qc.cancelQueries({ queryKey: key });
      const now = qc.getQueryData<ListSort[]>(key);
      const before = now?.find((s) => s.list === list);
      qc.setQueryData<ListSort[]>(key, (all) => withSort(all, { ...v, order: v.order ?? before?.order ?? [] }));
      return { before, loaded: now !== undefined };
    },
    onSuccess: (data, v) => {
      if (!newer(v)) qc.setQueryData<ListSort[]>(key, (all) => withSort(all, data));
    },
    onError: (_e, v, ctx) => {
      if (newer(v)) return;
      qc.setQueryData<ListSort[]>(key, (all) => {
        const rest = (all ?? []).filter((s) => s.list !== list);
        return ctx?.before ? [...rest, ctx.before] : rest;
      });
      void qc.invalidateQueries({ queryKey: key });
    },
    onSettled: (_d, _e, v, ctx) => {
      // The other lists' sorts were still loading, and this save stopped that.
      if (ctx && !ctx.loaded && !newer(v)) void qc.invalidateQueries({ queryKey: key });
    },
  };
}

export function useSaveSort(list: string) {
  const qc = useQueryClient();
  const userId = useSessionUserId() ?? "";
  return useMutation(saveSortOptions(qc, userId, list));
}
