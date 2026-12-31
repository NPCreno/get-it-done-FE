"use client";
import { useCallback, useEffect, useMemo } from "react";
import { useMutation, useMutationState, useQuery, useQueryClient } from "@tanstack/react-query";
import type { QueryClient, UseMutationOptions } from "@tanstack/react-query";
import { deleteTag, mergeTag, saveTagFilter, setTaskTags, updateTag } from "@/app/api/taskRequests";
import type { SaveTagFilterRequest, UpdateTagRequest } from "@/app/contracts/requests";
import { TagsSchema, type Tag, type TagFilter, type Tags } from "@/app/contracts/responses";
import { NO_TAG_FILTER, filterOf, withFilter, type PickedTags } from "@/lib/tags";
import { browserTimeZone } from "@/lib/whenLabel";
import { invalidateAll } from "./invalidation";
import { qk } from "./keys";
import { TASK_DATA_KEY, dataMutationOptions } from "./mutations";
import { useSessionUserId } from "./queries";
import { taggedSpec, tagsSpec } from "./specs";
import { must, type ApiError } from "./unwrap";

/** FEAT-26 tags: the query layer. One request holds my tags, their counts and every list's filter. */

export const TAG_FILTER_KEY = ["tagFilter"] as const;
export const TAG_EDIT_KEY = ["tagEdit"] as const;
const FILTER_TIMEOUT_MS = 10_000;

const cacheKey = (userId: string) => `gid:tags:${userId}`;

/** What this device saw last, so a list opens filtered instead of jumping into it. */
export function readTagCache(userId: string): Tags | undefined {
  try {
    const raw = window.localStorage.getItem(cacheKey(userId));
    return raw ? TagsSchema.parse(JSON.parse(raw)) : undefined;
  } catch {
    return undefined;
  }
}

function writeTagCache(userId: string, tags: Tags): void {
  try {
    window.localStorage.setItem(cacheKey(userId), JSON.stringify(tags));
  } catch {
    /* private mode: the list filters itself once the request answers */
  }
}

const NO_TAGS: Tag[] = [];

/** My tags by name. `known` is false until they load, and stays false on a backend without tags. */
export function useTags(): { known: boolean; tags: Tag[]; filters: TagFilter[] | undefined } {
  const id = useSessionUserId();
  const { data, isPlaceholderData } = useQuery({
    ...tagsSpec(id ?? ""),
    enabled: !!id,
    staleTime: 5 * 60_000,
    placeholderData: () => (id ? readTagCache(id) : undefined),
  });
  useEffect(() => {
    if (id && data && !isPlaceholderData) writeTagCache(id, data);
  }, [id, data, isPlaceholderData]);
  return useMemo(() => ({ known: !!data, tags: data?.tags ?? NO_TAGS, filters: data?.filters }), [data]);
}

/** Saves of one list's filter reach the server in order; while one is on its way the list already shows it. */
export function saveTagFilterOptions(qc: QueryClient, userId: string, list: string): UseMutationOptions<TagFilter, ApiError, SaveTagFilterRequest> {
  const key = qk.tags(userId);
  return {
    mutationKey: TAG_FILTER_KEY,
    scope: { id: `tagFilter:${userId}:${list}` },
    mutationFn: async (v) => must(await saveTagFilter(v, { asUser: userId, timeoutMs: FILTER_TIMEOUT_MS })).data,
    onSuccess: async (saved) => {
      // A read that started before this save would bring the old filter back.
      await qc.cancelQueries({ queryKey: key });
      qc.setQueryData<Tags>(key, (now) => now && { ...now, filters: withFilter(now.filters, saved) });
    },
    onSettled: () => void qc.invalidateQueries({ queryKey: key }),
  };
}

/** The tags picked for any list. A choice still being saved counts already; if it fails, the saved one is back. */
export function useTagFilters(): (list: string) => PickedTags {
  const { tags, filters } = useTags();
  const waiting = useMutationState({
    filters: { mutationKey: TAG_FILTER_KEY, status: "pending" },
    select: (m) => m.state.variables as SaveTagFilterRequest,
  });
  return useCallback(
    (list) => {
      const mine = waiting.filter((w) => w.list === list).at(-1);
      return mine ? filterOf([mine], list, tags) : filters ? filterOf(filters, list, tags) : NO_TAG_FILTER;
    },
    [waiting, filters, tags]
  );
}

/** The tags picked for one list, and how to change them. */
export function useTagFilter(list: string, onFailed?: () => void): [PickedTags, (next: PickedTags) => void] {
  const qc = useQueryClient();
  const userId = useSessionUserId() ?? "";
  const filterFor = useTagFilters();
  const { mutate } = useMutation(saveTagFilterOptions(qc, userId, list));
  const picked = useMemo(() => filterFor(list), [filterFor, list]);
  const set = useCallback(
    (next: PickedTags) => mutate({ list, tags: [...next.tags], match: next.match }, { onError: onFailed }),
    [mutate, list, onFailed]
  );
  return [picked, set];
}

/** Replaces my tags on a task, by name (the editor, after its fields). */
export function useSetTaskTags() {
  const qc = useQueryClient();
  const userId = useSessionUserId() ?? "";
  return useMutation(
    dataMutationOptions(qc, userId, TASK_DATA_KEY, "tags", (v: { taskId: string; tags: string[] }) => setTaskTags(v.taskId, v.tags))
  );
}

/** Settings › Tags: rename or recolor, merge into another, delete. */
export function useTagEdits() {
  const qc = useQueryClient();
  const userId = useSessionUserId() ?? "";
  const done = { mutationKey: TAG_EDIT_KEY, onSettled: () => invalidateAll(qc, [qk.tasks(userId)]) };
  const update = useMutation<Tag, ApiError, { id: string; body: UpdateTagRequest }>({
    ...done,
    mutationFn: async (v) => must(await updateTag(v.id, v.body)).data,
  });
  const merge = useMutation<void, ApiError, { id: string; into: string }>({
    ...done,
    mutationFn: async (v) => void must(await mergeTag(v.id, v.into)),
  });
  const remove = useMutation<void, ApiError, string>({ ...done, mutationFn: async (id) => void must(await deleteTag(id)) });
  return { update, merge, remove };
}

/** Every unfinished task with the tag, across projects. */
export function useTaggedTasks(tagId: string) {
  const id = useSessionUserId();
  return useQuery({ ...taggedSpec(id ?? "", tagId, browserTimeZone()), enabled: !!id });
}
