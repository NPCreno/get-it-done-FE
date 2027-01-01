"use client";
import { useCallback, useMemo, useState, useSyncExternalStore } from "react";
import { useQuery, useQueryClient, type QueryClient } from "@tanstack/react-query";
import {
  addTaskComment,
  deleteTaskComment,
  editTaskComment,
  getTaskComments,
  readTaskComments,
  restoreTaskComment,
  saveCommentFilter,
} from "@/app/api/commentRequests";
import { COMMENT_PAGE, COMMENT_PAGE_MAX, type CommentFilter } from "@/app/contracts/enums";
import type { TaskComment, TaskTimeline } from "@/app/contracts/responses";
import { outbox, type UnsentComment } from "@/lib/commentOutbox";
import { applyRead, type CommentRow } from "@/lib/comments";
import { invalidateUnlessMutating } from "./invalidation";
import { qk } from "./keys";
import { TASK_DATA_KEY } from "./mutations";
import { useSessionUserId } from "./queries";
import { failureOf, must, unwrap } from "./unwrap";

/** FEAT-29 comments on a task: the query layer. */

const SEND_TIMEOUT_MS = 20_000;
const time = (c: Pick<TaskComment, "created_at">) => new Date(c.created_at).getTime();

/** Puts an older page in front. */
export const withEarlier = (now: TaskTimeline, older: TaskTimeline): TaskTimeline => {
  const have = new Set(now.comments.map((c) => c.id));
  return { ...now, earlier: older.earlier, comments: [...older.comments.filter((c) => !have.has(c.id)), ...now.comments] };
};

/** Leaves out what wasn't loaded before, so reading again doesn't grow the list at the top. */
export function trimmedTo(t: TaskTimeline, oldest: TaskComment | undefined): TaskTimeline {
  const at = oldest ? t.comments.findIndex((c) => c.id === oldest.id) : -1;
  return at > 0 ? { ...t, earlier: t.earlier + at, comments: t.comments.slice(at) } : t;
}

/** Adds or replaces one comment, in order. */
export function withComment(t: TaskTimeline | undefined, c: TaskComment): TaskTimeline | undefined {
  if (!t) return t;
  const there = t.comments.some((x) => x.id === c.id);
  const comments = there ? t.comments.map((x) => (x.id === c.id ? c : x)) : [...t.comments, c].sort((a, b) => time(a) - time(b));
  return { ...t, comments, total: t.total + (there ? 0 : 1) };
}

export function withoutComment(t: TaskTimeline | undefined, id: string): TaskTimeline | undefined {
  if (!t || !t.comments.some((c) => c.id === id)) return t;
  return { ...t, comments: t.comments.filter((c) => c.id !== id), total: Math.max(0, t.total - 1) };
}

/**
 * The newest comments and the history. Reading again (someone commented, the task changed) keeps everything already
 * loaded above.
 */
export const timelineSpec = (qc: QueryClient, userId: string, taskId: string, around?: string) => ({
  queryKey: qk.comments(userId, taskId),
  queryFn: async ({ signal }: { signal: AbortSignal }): Promise<TaskTimeline> => {
    const oldest = qc.getQueryData<TaskTimeline>(qk.comments(userId, taskId))?.comments[0];
    let t = unwrap(await getTaskComments(taskId, { around: oldest?.id ?? around }, { signal }));
    while (oldest && t.earlier > 0 && t.comments.length > 0 && time(t.comments[0]) > time(oldest))
      t = withEarlier(t, unwrap(await getTaskComments(taskId, { before: t.comments[0].id, limit: COMMENT_PAGE_MAX }, { signal })));
    return trimmedTo(t, oldest);
  },
});

export function useTaskTimeline(taskId: string, around?: string) {
  const qc = useQueryClient();
  const userId = useSessionUserId() ?? "";
  const query = useQuery({ ...timelineSpec(qc, userId, taskId, around), enabled: !!userId, staleTime: 0 });
  const { data } = query;
  const [loadingEarlier, setLoading] = useState(false);

  const loadEarlier = useCallback(
    async (upTo?: string): Promise<boolean> => {
      const first = data?.comments[0];
      if (!first || !data.earlier || loadingEarlier) return true;
      setLoading(true);
      try {
        const older = unwrap(await getTaskComments(taskId, upTo ? { around: upTo } : { before: first.id, limit: COMMENT_PAGE }));
        qc.setQueryData<TaskTimeline>(qk.comments(userId, taskId), (now) => (now ? withEarlier(now, older) : now));
        return true;
      } catch {
        return false;
      } finally {
        setLoading(false);
      }
    },
    [data, loadingEarlier, qc, taskId, userId]
  );
  return { query, loadEarlier, loadingEarlier };
}

/** After a comment changed: the rows that show it, and the timelines (a deleted one leaves a line). */
const refresh = (qc: QueryClient, userId: string) => void invalidateUnlessMutating(qc, TASK_DATA_KEY, [qk.tasks(userId)]);

/** Writing, editing and deleting, for one task. */
export function useCommentActions(taskId: string) {
  const qc = useQueryClient();
  const userId = useSessionUserId() ?? "";
  return useMemo(() => {
    const key = qk.comments(userId, taskId);
    const write = (fn: (t: TaskTimeline | undefined) => TaskTimeline | undefined) => qc.setQueryData<TaskTimeline>(key, fn);
    return {
      edit: async (id: string, body: string, mentions: string[]) => {
        const saved = must(await editTaskComment(id, { body, mentions })).data;
        write((t) => withComment(t, saved));
        refresh(qc, userId);
      },
      remove: async (c: TaskComment) => {
        await qc.cancelQueries({ queryKey: key });
        write((t) => withoutComment(t, c.id));
        try {
          must(await deleteTaskComment(c.id));
        } catch (error) {
          // Someone else deleted it first: it is gone, which is what was asked for.
          if (failureOf(error).status !== 404) {
            write((t) => withComment(t, c));
            throw error;
          }
        }
        refresh(qc, userId);
      },
      restore: async (id: string) => {
        const back = must(await restoreTaskComment(id)).data;
        write((t) => withComment(t, back));
        refresh(qc, userId);
      },
      /** Everything up to `last` was seen. Quiet: a failure only leaves them new. */
      markRead: async (last: TaskComment, templateId: string | null) => {
        const r = await readTaskComments(taskId, last.id);
        if (!r.ok) return;
        write((t) => t && { ...t, comments: t.comments.map((c) => (c.unread && time(c) <= time(last) ? { ...c, unread: false } : c)) });
        qc.setQueriesData<CommentRow[]>({ queryKey: qk.tasks(userId) }, (list) => applyRead(list, taskId, templateId));
        void qc.invalidateQueries({ queryKey: qk.notifications(userId) });
      },
      setFilter: (filter: CommentFilter) => {
        qc.setQueriesData<TaskTimeline>({ queryKey: qk.commentsAll(userId) }, (t) => t && { ...t, filter });
        void saveCommentFilter(filter);
      },
    };
  }, [qc, taskId, userId]);
}

/** Sends one (again). It is in the outbox while it travels, and stays there, "Not sent", when it fails. */
export async function sendComment(qc: QueryClient, userId: string, c: UnsentComment): Promise<void> {
  outbox.put(userId, { ...c, state: "sending" });
  try {
    const { taskId, id, body, mentions, scope, files } = c;
    const sent = must(await addTaskComment(taskId, { id, body, mentions, scope, ...(files?.length ? { files: files.map((f) => f.id) } : {}) }, { asUser: userId, timeoutMs: SEND_TIMEOUT_MS })).data;
    await qc.cancelQueries({ queryKey: qk.comments(userId, taskId) });
    qc.setQueryData<TaskTimeline>(qk.comments(userId, taskId), (t) => withComment(t, sent));
    outbox.drop(userId, id);
    refresh(qc, userId);
  } catch {
    outbox.put(userId, { ...c, state: "failed" });
  }
}

export function useUnsent(taskId: string): readonly UnsentComment[] {
  const userId = useSessionUserId() ?? "";
  const all = useSyncExternalStore(
    outbox.subscribe,
    () => outbox.all(userId),
    () => outbox.all("")
  );
  return useMemo(() => all.filter((c) => c.taskId === taskId), [all, taskId]);
}

/** What couldn't be sent goes once more by itself when the connection is back (`CommentsHost`). */
export function retryUnsent(qc: QueryClient, userId: string): void {
  for (const c of outbox.all(userId)) if (c.state === "failed" && !c.retried) void sendComment(qc, userId, { ...c, retried: true });
}
