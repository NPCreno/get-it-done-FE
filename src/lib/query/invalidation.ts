import type { MutationKey, QueryClient, QueryKey } from "@tanstack/react-query";
import { qk } from "./keys";

/** Every mutation names exactly what it invalidates, here and only here. */
export type DataEvent =
  | "task" // created, updated, deleted, recurring deleted, status set
  | "description" // FEAT-30: a task's description
  | "tags" // FEAT-26: my tags on a task
  | "subtask-structure" // created, renamed or deleted
  | "subtask-status"
  | "project-saved" // created or updated
  | "project-deleted"
  | "focus-session" // R3: a focus round was recorded (the overview's and summaries' focus numbers)
  | "profile"
  | "pomodoro-style" // FEAT-10: the Profile picker's own save
  | "appearance" // RD-1: the Appearance card's own save (theme and mode)
  | "notifications" // read state changed, or cleared
  | "notification-read" // R4: one row read; the Unread tab keeps it until its next refetch
  | "preferences" // R4: a notification switch, the zone, or the password (its date)
  | "api-tokens" // created or revoked (FEAT-07)
  | "recovery-codes" // FEAT-12: a new set was created (the count and date; never the codes)
  | "oauth-grants"; // an app connected (consent allowed) or disconnected (FEAT-07d)

export function invalidationsFor(event: DataEvent, userId: string): QueryKey[] {
  switch (event) {
    case "task":
    case "subtask-status":
      return [qk.tasks(userId), qk.analytics(userId), qk.projects(userId)];
    case "subtask-structure":
    case "description":
    case "tags":
      return [qk.tasks(userId)];
    case "project-saved":
      return [qk.projects(userId), qk.analytics(userId)];
    case "focus-session":
      return [qk.projects(userId)];
    case "project-deleted":
      return [qk.projects(userId), qk.tasks(userId), qk.analytics(userId)];
    case "profile":
    case "pomodoro-style":
    case "appearance":
      return [qk.profile(userId)];
    case "notifications":
      return [qk.notifications(userId)];
    case "notification-read":
      return [qk.notificationsList(userId, "all")];
    case "preferences":
      return [qk.preferences(userId)];
    case "api-tokens":
      return [qk.apiTokens(userId)];
    case "recovery-codes":
      return [qk.recoveryCodes(userId)];
    case "oauth-grants":
      return [qk.oauthGrants(userId)];
  }
}

/** Resolves when every matching ACTIVE query has refetched (a failed refetch does not throw). */
export async function invalidateAll(qc: QueryClient, keys: QueryKey[]): Promise<void> {
  await Promise.all(keys.map((queryKey) => qc.invalidateQueries({ queryKey })));
}

/**
 * Concurrent-burst gate: `isMutating` includes the settling mutation, so only
 * the LAST mutation of an overlapping burst invalidates. Returns the promise
 * so TanStack awaits it before the mutation settles (isPending covers it).
 */
export function gatedInvalidate(qc: QueryClient, mutationKey: MutationKey, keys: QueryKey[]): Promise<void> | undefined {
  return qc.isMutating({ mutationKey }) === 1 ? invalidateAll(qc, keys) : undefined;
}

/** FEAT-05 chat events. They name a project, so they have their own table. */
export type ChatDataEvent =
  | "chat-members" // added by the owner
  | "chat-member-removed" // removed by the owner (FEAT-09: their tasks go back to the owner)
  | "chat-left" // this user left the project
  | "chat-message" // sent or deleted
  | "chat-read"; // this user's read point moved (FEAT-08)

export function chatInvalidationsFor(event: ChatDataEvent, userId: string, projectId: string): QueryKey[] {
  switch (event) {
    case "chat-members":
      return [qk.chatMembers(userId, projectId), qk.sharedProjects(userId)];
    case "chat-member-removed":
      // FEAT-09: the removed member's tasks go back to the owner, and the owner (the actor) gets no
      // `tasks` event, so the task data is refreshed here too.
      return [qk.chatMembers(userId, projectId), qk.sharedProjects(userId), ...tasksInvalidationsFor(userId, projectId)];
    case "chat-left":
      // That chat's badge goes too; and (FEAT-09) the tasks I was responsible for there leave my board.
      return [qk.sharedProjects(userId), qk.chatUnread(userId), ...tasksInvalidationsFor(userId, projectId)];
    case "chat-read":
      return [qk.chatUnread(userId)];
    case "chat-message":
      // Nothing: the mutation writes its own response into the cache and the socket
      // delivers everyone else's. A refetch would reload every loaded page of history.
      return [];
  }
}

/**
 * FEAT-09: what a change to a task in one project refreshes: that project's task list, my task
 * board and the dashboard widgets. Used by the assignee mutation and by the `tasks` SSE event.
 */
export function tasksInvalidationsFor(userId: string, projectId: string): QueryKey[] {
  return [qk.projectTasksOf(userId, projectId), qk.upcomingAll(userId), qk.starredAll(userId), qk.commentsAll(userId), qk.filesAll(userId), qk.analytics(userId)];
}

/** FEAT-29: someone else commented in a project: the open timelines and the rows that show its comments. */
export function commentsInvalidationsFor(userId: string, projectId: string): QueryKey[] {
  return [qk.commentsAll(userId), qk.filesAll(userId), qk.projectTasksOf(userId, projectId), qk.upcomingAll(userId), qk.starredAll(userId)];
}

/**
 * FEAT-15 a board move: both boards' tasks and my task board. A move to another board also changes the
 * projects' counts and next tasks (the projects prefix) and per-project report totals (analytics). Board filters are never invalidated by
 * tasks: only my own save changes them, and the save writes the server's answer into the cache.
 */
export function boardMoveInvalidations(userId: string, fromProjectId: string, toProjectId: string): QueryKey[] {
  if (fromProjectId === toProjectId) return [qk.projectTasksOf(userId, toProjectId)];
  return [
    qk.projectTasksOf(userId, fromProjectId),
    qk.projectTasksOf(userId, toProjectId),
    qk.upcomingAll(userId),
    qk.starredAll(userId),
    qk.projects(userId),
    qk.analytics(userId),
  ];
}

/**
 * For changes made by someone else (the SSE `tasks` event): invalidate now unless one of my own
 * mutations with this key is in flight. That mutation's settle invalidates (a superset) when it
 * ends, so nothing is lost, and its optimistic state is not overwritten by a mid-flight refetch.
 */
export function invalidateUnlessMutating(
  qc: QueryClient,
  mutationKey: MutationKey,
  keys: QueryKey[]
): Promise<void> | undefined {
  return qc.isMutating({ mutationKey }) === 0 ? invalidateAll(qc, keys) : undefined;
}
