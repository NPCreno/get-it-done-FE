import { z } from "zod";
import { apiClient } from "@/lib/apiClient";
import { COMMENT_FILTERS, type CommentFilter } from "../contracts/enums";
import { AddCommentRequestSchema, EditCommentRequestSchema } from "../contracts/requests";
import type { AddCommentRequest, EditCommentRequest } from "../contracts/requests";
import { TaskCommentSchema, TaskTimelineSchema } from "../contracts/responses";
import { commentFilterPath, taskCommentPath, taskCommentRestorePath, taskCommentsPath, taskCommentsReadPath } from "./paths";

// FEAT-29 comments on a task. Every route takes the caller from the token; someone who can't open the task gets a 404.

type Opts = { signal?: AbortSignal };

/** A page: the newest (reaching back to the first unread, or to `around`), or the ones before `before`. */
export const getTaskComments = (taskId: string, q: { limit?: number; before?: string; around?: string }, opts?: Opts) =>
  apiClient(taskCommentsPath(taskId), {
    query: q,
    schema: TaskTimelineSchema,
    signal: opts?.signal,
    fallbackError: "Couldn't load the comments",
  });

/** Sending the same `id` again returns the comment already there. */
export const addTaskComment = (taskId: string, body: AddCommentRequest, opts?: { asUser?: string; timeoutMs?: number }) =>
  apiClient(taskCommentsPath(taskId), {
    method: "POST",
    body,
    requestSchema: AddCommentRequestSchema,
    schema: TaskCommentSchema,
    asUser: opts?.asUser,
    timeoutMs: opts?.timeoutMs,
    fallbackError: "Couldn't send the comment",
  });

export const editTaskComment = (id: string, body: EditCommentRequest) =>
  apiClient(taskCommentPath(id), {
    method: "PATCH",
    body,
    requestSchema: EditCommentRequestSchema,
    schema: TaskCommentSchema,
    fallbackError: "Couldn't save the comment",
  });

export const deleteTaskComment = (id: string) =>
  apiClient(taskCommentPath(id), { method: "DELETE", expect: "none", fallbackError: "Couldn't delete the comment" });

/** My own delete, for 10 minutes. */
export const restoreTaskComment = (id: string) =>
  apiClient(taskCommentRestorePath(id), {
    method: "POST",
    schema: TaskCommentSchema,
    fallbackError: "Couldn't bring the comment back",
  });

/** I have seen everything up to this comment. */
export const readTaskComments = (taskId: string, commentId: string) =>
  apiClient(taskCommentsReadPath(taskId), {
    method: "POST",
    body: { comment_id: commentId },
    expect: "none",
    fallbackError: "Couldn't mark the comments read",
  });

export const saveCommentFilter = (filter: CommentFilter) =>
  apiClient(commentFilterPath(), {
    method: "PUT",
    body: { filter },
    requestSchema: z.object({ filter: z.enum(COMMENT_FILTERS) }),
    expect: "none",
    fallbackError: "Couldn't save the filter",
  });
