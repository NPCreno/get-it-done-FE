"use client";
import { useCallback, useEffect, useMemo } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { QueryClient, UseMutationOptions } from "@tanstack/react-query";
import { saveTableView } from "@/app/api/taskRequests";
import { TableViewSchema, type TableView } from "@/app/contracts/responses";
import { fullView } from "@/lib/tableView";
import { qk } from "./keys";
import { useSessionUserId } from "./queries";
import { tableViewsSpec } from "./specs";
import { must, type ApiError } from "./unwrap";

/** FEAT-27: how I left each table. One request holds them all; this device keeps a copy so a table opens as it was. */

export const TABLE_VIEW_KEY = ["tableView"] as const;
const SAVE_TIMEOUT_MS = 10_000;
const cacheKey = (userId: string) => `gid:table-views:${userId}`;

export function readTableViewCache(userId: string): TableView[] | undefined {
  try {
    const raw = window.localStorage.getItem(cacheKey(userId));
    return raw ? TableViewSchema.array().parse(JSON.parse(raw)) : undefined;
  } catch {
    return undefined;
  }
}

function writeTableViewCache(userId: string, views: readonly TableView[]): void {
  try {
    window.localStorage.setItem(cacheKey(userId), JSON.stringify(views));
  } catch {
    /* private mode: the table opens with its defaults until the request answers */
  }
}

export const withView = (all: readonly TableView[] | undefined, next: TableView): TableView[] => [
  ...(all ?? []).filter((v) => v.list !== next.list),
  next,
];

/**
 * The table redraws at once and keeps the choice on this device whatever the server says (an older backend has no
 * such route). Saves of one table go out in order; only a failure of the newest one is told.
 */
export function saveTableViewOptions(qc: QueryClient, userId: string, list: string): UseMutationOptions<TableView, ApiError, TableView> {
  const key = qk.tableViews(userId);
  return {
    mutationKey: TABLE_VIEW_KEY,
    scope: { id: `tableView:${userId}:${list}` },
    mutationFn: async (v) => must(await saveTableView(v, { asUser: userId, timeoutMs: SAVE_TIMEOUT_MS })).data,
    onMutate: async (v) => {
      const next = withView(qc.getQueryData<TableView[]>(key) ?? readTableViewCache(userId), v);
      qc.setQueryData<TableView[]>(key, next);
      writeTableViewCache(userId, next);
      // A read that started before this save would bring the old view back.
      await qc.cancelQueries({ queryKey: key });
      qc.setQueryData<TableView[]>(key, (now) => withView(now, v));
    },
  };
}

/** One table's view, complete (see `fullView`), and how to change it. `onFailed`: the save didn't reach the server. */
export function useTableView(list: string, onFailed?: (e: ApiError) => void): [TableView, (next: TableView) => void] {
  const qc = useQueryClient();
  const id = useSessionUserId() ?? "";
  const { data, isPlaceholderData } = useQuery({
    ...tableViewsSpec(id),
    enabled: !!id,
    staleTime: 5 * 60_000,
    placeholderData: () => (id ? readTableViewCache(id) : undefined),
  });
  useEffect(() => {
    if (id && data && !isPlaceholderData) writeTableViewCache(id, data);
  }, [id, data, isPlaceholderData]);
  const { mutate } = useMutation(saveTableViewOptions(qc, id, list));
  const view = useMemo(() => fullView(data?.find((v) => v.list === list), list), [data, list]);
  const set = useCallback((next: TableView) => mutate(next, { onError: onFailed }), [mutate, onFailed]);
  return [view, set];
}
