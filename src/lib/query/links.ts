"use client";
import { useCallback, useSyncExternalStore } from "react";
import { keepPreviousData, useQuery, useQueryClient, type QueryClient } from "@tanstack/react-query";
import { addTaskLinks, getLinkChoices, removeTaskLinks, restoreTaskLinks } from "@/app/api/linkRequests";
import type { LinkedTask, LinkSummary } from "@/app/contracts/linkRows";
import { LINK_BATCH_MAX, LINK_IDS_MAX, type LinkPair, type TaskLink } from "@/app/contracts/links";
import type { ITask } from "@/app/interface/ITask";
import { invalidateAll } from "./invalidation";
import { qk } from "./keys";
import { useSessionUserId } from "./queries";
import { must, unwrap } from "./unwrap";

/** FEAT-32: links between tasks. They live on the task rows, so a change draws there and the lists are read again. */

type Row = Pick<ITask, "task_id" | "title" | "status" | "due_date" | "project_id" | "project_title"> & { links?: LinkSummary | null };

function rowsOf(qc: QueryClient, userId: string): Row[] {
  return qc.getQueriesData<unknown>({ queryKey: qk.tasks(userId) }).flatMap(([, list]) => (Array.isArray(list) ? (list as Row[]) : []));
}
const cached = (qc: QueryClient, userId: string, id: string) => rowsOf(qc, userId).find((t) => t?.task_id === id && "links" in t);

/** The task as the lists have it now. */
export function useCachedTask(taskId: string): Row | undefined {
  const qc = useQueryClient();
  const userId = useSessionUserId() ?? "";
  const read = useCallback(() => cached(qc, userId, taskId), [qc, userId, taskId]);
  const subscribe = useCallback((cb: () => void) => qc.getQueryCache().subscribe(cb), [qc]);
  return useSyncExternalStore(subscribe, read, read);
}

const NONE: LinkSummary = { after: [], before: [], ready_at: null };
const orNull = (l: LinkSummary): LinkSummary | null => (l.after.length || l.before.length ? l : null);

function patch(qc: QueryClient, userId: string, change: (t: Row) => LinkSummary | null | undefined): void {
  qc.setQueriesData<unknown>({ queryKey: qk.tasks(userId) }, (list: unknown) => {
    if (!Array.isArray(list)) return list;
    let hit = false;
    const next = (list as Row[]).map((t) => {
      const links = t && "links" in t ? change(t) : undefined;
      if (links === undefined) return t;
      hit = true;
      return { ...t, links };
    });
    return hit ? next : list;
  });
}

/** Drawn on both rows before the lists are read again. */
function putLinks(qc: QueryClient, userId: string, added: readonly TaskLink[]): void {
  const side = (l: TaskLink, id: string): LinkedTask | null => {
    const t = cached(qc, userId, id);
    return t
      ? { id: l.id, task_id: id, title: t.title, due_date: t.due_date, project_id: t.project_id, project_title: t.project_title ?? null, done: t.status === "Complete", trashed: false }
      : null;
  };
  const known = added.map((l) => ({ l, before: side(l, l.before), after: side(l, l.after) }));
  patch(qc, userId, (t) => {
    const after = known.flatMap((k) => (k.l.after === t.task_id && k.before ? [k.before] : []));
    const before = known.flatMap((k) => (k.l.before === t.task_id && k.after ? [k.after] : []));
    if (!after.length && !before.length) return undefined;
    const was = t.links ?? NONE;
    return { after: [...after, ...was.after], before: [...before, ...was.before], ready_at: after.some((a) => !a.done) ? null : was.ready_at };
  });
}

const refresh = (qc: QueryClient, userId: string) => void invalidateAll(qc, [qk.tasks(userId)]);

/** All of them or none (up to 100 at a time). */
export async function addLinks(qc: QueryClient, userId: string, links: LinkPair[]): Promise<TaskLink[]> {
  const added: TaskLink[] = [];
  try {
    for (let i = 0; i < links.length; i += LINK_BATCH_MAX) added.push(...unwrap(await addTaskLinks(links.slice(i, i + LINK_BATCH_MAX))).links);
  } finally {
    await qc.cancelQueries({ queryKey: qk.tasks(userId) });
    putLinks(qc, userId, added);
    refresh(qc, userId);
  }
  return added;
}

export async function removeLinks(qc: QueryClient, userId: string, ids: string[]): Promise<string[]> {
  const gone = new Set(ids);
  await qc.cancelQueries({ queryKey: qk.tasks(userId) });
  patch(qc, userId, (t) => {
    const had = t.links;
    if (!had || ![...had.after, ...had.before].some((l) => gone.has(l.id))) return undefined;
    return orNull({ ...had, after: had.after.filter((l) => !gone.has(l.id)), before: had.before.filter((l) => !gone.has(l.id)) });
  });
  try {
    const out: string[] = [];
    for (let i = 0; i < ids.length; i += LINK_IDS_MAX) out.push(...unwrap(await removeTaskLinks(ids.slice(i, i + LINK_IDS_MAX))).ids);
    return out;
  } finally {
    refresh(qc, userId);
  }
}

export async function restoreLinks(qc: QueryClient, userId: string, ids: string[]): Promise<void> {
  try {
    for (let i = 0; i < ids.length; i += LINK_IDS_MAX) must(await restoreTaskLinks(ids.slice(i, i + LINK_IDS_MAX)));
  } finally {
    refresh(qc, userId);
  }
}

/** What the picker offers. Under `tasks`, so a new link marks the circles again. */
export function useLinkChoices(tasks: readonly string[], q: string) {
  const id = useSessionUserId();
  return useQuery({
    queryKey: qk.linkChoices(id ?? "", tasks, q),
    queryFn: async ({ signal }) => unwrap(await getLinkChoices(tasks.slice(0, LINK_BATCH_MAX), q, { signal })).tasks,
    enabled: !!id && tasks.length > 0,
    placeholderData: keepPreviousData,
    staleTime: 0,
    gcTime: 30_000,
  });
}
