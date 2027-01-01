import { apiClient, apiPath } from "@/lib/apiClient";
import { browserTimeZone } from "@/lib/whenLabel";
import type { TaskStatus } from "../contracts/enums";
import {
  distributionMonthsPath,
  monthPath,
  reviewMonthPath,
  streakPath,
  subTaskStatusPath,
  taskAssigneePath,
  taskDescriptionEditingPath,
  taskDescriptionPath,
  taskPositionPath,
  taskStarPath,
  taskRepeatPath,
  taskStatusPath,
  tasksStarredPath,
  tableViewsPath,
  taskSortsPath,
  taskTagsPath,
  tagFiltersPath,
  tagMergePath,
  tagPath,
  tagTasksPath,
  tagsPath,
  todayPath,
} from "./paths";
import {
  DashboardDataSchema,
  DistributionMonthsSchema,
  DistributionSchema,
  MonthSchema,
  MovedTaskSchema,
  ProjectTaskSchema,
  ReviewMonthSchema,
  SavedDescriptionSchema,
  StarredTaskSchema,
  StarResultSchema,
  ListSortSchema,
  StreakSchema,
  TableViewSchema,
  type TableView,
  TagFilterSchema,
  TagSchema,
  TagsSchema,
  TaskTagsResultSchema,
  TaskListItemSchema,
  TaskRepeatSchema,
  TodaySchema,
  TrendPointSchema,
} from "../contracts/responses";
import {
  CreateSubTaskRequestSchema,
  CreateTaskRequestSchema,
  SetTaskAssigneeRequestSchema,
  SaveDescriptionRequestSchema,
  type SaveDescriptionRequest,
  StarTaskRequestSchema,
  SaveSortRequestSchema,
  type SaveSortRequest,
  MergeTagRequestSchema,
  SaveTagFilterRequestSchema,
  type SaveTagFilterRequest,
  SetTaskTagsRequestSchema,
  UpdateTagRequestSchema,
  type UpdateTagRequest,
  MoveTaskRequestSchema,
  type MoveTaskRequest,
  UpdateRepeatRequestSchema,
  type UpdateRepeatRequest,
  UpdateTaskRequestSchema,
} from "../contracts/requests";
import type { CreateSubTaskDraft, CreateTaskDraft, UpdateTaskDraft } from "../contracts/mappers";

interface CallOptions {
  signal?: AbortSignal;
  timeoutMs?: number;
}

// The owner comes from the token; nothing here takes a user id for writes.
export const createTaskApi = (payload: CreateTaskDraft) =>
  apiClient("/tasks/create", {
    method: "POST",
    body: payload,
    requestSchema: CreateTaskRequestSchema,
    fallbackError: "Failed to create task",
  });

export const updateTaskApi = (taskId: string, payload: UpdateTaskDraft) =>
  apiClient(apiPath`/tasks/${taskId}`, {
    method: "PATCH",
    body: payload,
    requestSchema: UpdateTaskRequestSchema,
    fallbackError: "Failed to update task",
  });

// FEAT-21: a delete moves the task to the trash (the answer's `data.trash_id` is for Undo). `skip` (a missed
// repeating day) hides it without a trash entry.
export const deleteTaskApi = (taskId: string, opts?: { skip?: boolean }) =>
  apiClient(apiPath`/tasks/${taskId}`, {
    method: "DELETE",
    ...(opts?.skip ? { query: { skip: "true" } } : {}),
    fallbackError: "Failed to delete task",
  });

export const deleteSubTaskApi = (taskSubInstance_id: string) =>
  apiClient(apiPath`/tasks/subTask/${taskSubInstance_id}`, {
    method: "DELETE",
    fallbackError: "Failed to delete subtask",
  });

/** SUB-01: rename a subtask (BE trims; 2–100 characters). */
export const renameSubTaskApi = (taskSubInstance_id: string, title: string) =>
  apiClient(apiPath`/tasks/subTask/${taskSubInstance_id}`, {
    method: "PATCH",
    body: { title },
    fallbackError: "Failed to rename subtask",
  });

export const deleteRecurringTasksApi = (taskTemplate_id: string) =>
  apiClient(apiPath`/tasks/deleteRecurringTasks/${taskTemplate_id}`, {
    method: "DELETE",
    fallbackError: "Failed to delete recurring tasks",
  });

export const getTasksByUser = (userId: string, startDate: string, endDate: string, opts?: { signal?: AbortSignal }) =>
  apiClient(apiPath`/tasks/getTasksByUser/${userId}`, {
    query: { startDate, endDate },
    schema: TaskListItemSchema.array(),
    signal: opts?.signal,
    fallbackError: "Failed to load tasks",
  });

// The backend returns a raw array here, not an envelope. BUG-10: `repeats=series` folds each repeating task into
// one row (today's copy, else the next) with a `repeat` block; `tz` is the zone "today" is read in.
export const getTasksByProject = (project_id: string, startDate: string, endDate: string, opts?: { signal?: AbortSignal }) =>
  apiClient(apiPath`/tasks/getTasksByProj/${project_id}`, {
    query: { startDate, endDate, repeats: "series", tz: browserTimeZone() },
    expect: "raw",
    schema: ProjectTaskSchema.array(),
    signal: opts?.signal,
    fallbackError: "Failed to load project tasks",
  });

/** FEAT-22: every unfinished task I starred, across projects (one row per repeating series). */
export const getStarredTasks = (tz: string, opts?: { signal?: AbortSignal }) =>
  apiClient(tasksStarredPath(), {
    query: { tz },
    schema: StarredTaskSchema.array(),
    signal: opts?.signal,
    fallbackError: "Failed to load starred tasks",
  });

/** FEAT-22: my own star on a task I can see; on a repeating task it is the whole series'. */
export const setTaskStar = (taskId: string, starred: boolean, opts?: CallOptions) =>
  apiClient(taskStarPath(taskId), {
    method: "PATCH",
    body: { starred },
    requestSchema: StarTaskRequestSchema,
    schema: StarResultSchema,
    signal: opts?.signal,
    timeoutMs: opts?.timeoutMs,
    fallbackError: "Failed to star the task",
  });

/** FEAT-23: my sort and manual order of every list I have sorted. */
export const getTaskSorts = (opts?: { signal?: AbortSignal }) =>
  apiClient(taskSortsPath(), {
    schema: ListSortSchema.array(),
    signal: opts?.signal,
    fallbackError: "Failed to load your sorts",
  });

/** FEAT-23: saves one list's sort and, when sent, its manual order. */
export const saveTaskSort = (body: SaveSortRequest, opts?: CallOptions & { asUser?: string }) =>
  apiClient(taskSortsPath(), {
    method: "PUT",
    body,
    asUser: opts?.asUser,
    requestSchema: SaveSortRequestSchema,
    schema: ListSortSchema,
    signal: opts?.signal,
    timeoutMs: opts?.timeoutMs,
    fallbackError: "Failed to save the sort",
  });

/** FEAT-27: how I left every table I changed; an older backend answers 404. */
export const getTableViews = (opts?: { signal?: AbortSignal }) =>
  apiClient(tableViewsPath(), { schema: TableViewSchema.array(), signal: opts?.signal, fallbackError: "Failed to load your table" });

export const saveTableView = (body: TableView, opts?: CallOptions & { asUser?: string }) =>
  apiClient(tableViewsPath(), {
    method: "PUT",
    body,
    asUser: opts?.asUser,
    requestSchema: TableViewSchema,
    schema: TableViewSchema,
    timeoutMs: opts?.timeoutMs,
    fallbackError: "Failed to save the table",
  });

/** FEAT-26: my tags with their open task counts, and each list's tag filter; an older backend answers 404. */
export const getTags = (opts?: { signal?: AbortSignal }) =>
  apiClient(tagsPath(), { schema: TagsSchema, signal: opts?.signal, fallbackError: "Failed to load your tags" });

/** FEAT-26: replaces my tags on a task (on a repeating one, on its series). */
export const setTaskTags = (taskId: string, tags: string[]) =>
  apiClient(taskTagsPath(taskId), {
    method: "PUT",
    body: { tags },
    requestSchema: SetTaskTagsRequestSchema,
    schema: TaskTagsResultSchema,
    fallbackError: "Failed to save the tags",
  });

export const saveTagFilter = (body: SaveTagFilterRequest, opts?: CallOptions & { asUser?: string }) =>
  apiClient(tagFiltersPath(), {
    method: "PUT",
    body,
    asUser: opts?.asUser,
    requestSchema: SaveTagFilterRequestSchema,
    schema: TagFilterSchema,
    timeoutMs: opts?.timeoutMs,
    fallbackError: "Failed to save the tag filter",
  });

export const updateTag = (tagId: string, body: UpdateTagRequest) =>
  apiClient(tagPath(tagId), {
    method: "PATCH",
    body,
    requestSchema: UpdateTagRequestSchema,
    schema: TagSchema,
    fallbackError: "Failed to change the tag",
  });

export const mergeTag = (tagId: string, into: string) =>
  apiClient(tagMergePath(tagId), {
    method: "POST",
    body: { into },
    requestSchema: MergeTagRequestSchema,
    expect: "none",
    fallbackError: "Failed to merge the tags",
  });

export const deleteTag = (tagId: string) =>
  apiClient(tagPath(tagId), { method: "DELETE", expect: "none", fallbackError: "Failed to delete the tag" });

/** FEAT-26: every unfinished task with the tag, across projects, in the starred list's shape. */
export const getTaggedTasks = (tagId: string, tz: string, opts?: { signal?: AbortSignal }) =>
  apiClient(tagTasksPath(tagId), {
    query: { tz },
    schema: StarredTaskSchema.array(),
    signal: opts?.signal,
    fallbackError: "Failed to load the tagged tasks",
  });

export const getDashboardData = (userId: string, startDate: string, endDate: string, opts?: { signal?: AbortSignal }) =>
  apiClient(apiPath`/tasks/getDashboardData/${userId}`, {
    query: { startDate, endDate },
    schema: DashboardDataSchema,
    signal: opts?.signal,
    fallbackError: "Failed to load dashboard",
  });

// R6: every analytics request names the zone its days are in (BE R6a §0); the key holds the same value.
export const getTaskCompletionTrend = (
  userId: string,
  startDate: string,
  endDate: string,
  tz: string,
  opts?: { signal?: AbortSignal }
) =>
  apiClient(apiPath`/tasks/completion-trend/${userId}`, {
    query: { startDate, endDate, tz },
    schema: TrendPointSchema.array(),
    signal: opts?.signal,
    fallbackError: "Failed to load completion trend",
  });

export const getTaskDistributionData = (
  userId: string,
  month: string,
  year: string,
  tz: string,
  opts?: { signal?: AbortSignal }
) =>
  apiClient(apiPath`/tasks/task-distribution/${userId}`, {
    query: { month, year, tz },
    schema: DistributionSchema.array(),
    signal: opts?.signal,
    fallbackError: "Failed to load task distribution",
  });

/** UX-07: the local months (1-12, ascending) of `year` whose task distribution has a count. */
export const getTaskDistributionMonths = (userId: string, year: string, tz: string, opts?: { signal?: AbortSignal }) =>
  apiClient(distributionMonthsPath(userId), {
    query: { year, tz },
    schema: DistributionMonthsSchema,
    signal: opts?.signal,
    fallbackError: "Failed to load task distribution months",
  });

export const getStreakCount = (userId: string, tz: string, opts?: { signal?: AbortSignal }) =>
  apiClient(streakPath(userId), {
    query: { tz },
    schema: StreakSchema,
    signal: opts?.signal,
    fallbackError: "Failed to load streak",
  });

/** R6 (BE R6a §2a): today's wins: done today (newest first), done and planned counts. */
export const getToday = (userId: string, tz: string, opts?: { signal?: AbortSignal }) =>
  apiClient(todayPath(userId), {
    query: { tz },
    schema: TodaySchema,
    signal: opts?.signal,
    fallbackError: "Failed to load today",
  });

/** R6 (BE R6a §2b): one month's done counts per local day, with totals. `month` is "YYYY-MM", never in the future. */
export const getMonth = (userId: string, month: string, tz: string, opts?: { signal?: AbortSignal }) =>
  apiClient(monthPath(userId), {
    query: { month, tz },
    schema: MonthSchema,
    signal: opts?.signal,
    fallbackError: "Failed to load the month",
  });

/** RD-5 (BE RD-5a §2): the month in review. `month` is "YYYY-MM", never in the future. */
export const getReviewMonth = (userId: string, month: string, tz: string, opts?: { signal?: AbortSignal }) =>
  apiClient(reviewMonthPath(userId), {
    query: { month, tz },
    schema: ReviewMonthSchema,
    signal: opts?.signal,
    fallbackError: "Failed to load the month in review",
  });

export const updateTaskStatus = (taskId: string, status: TaskStatus, opts?: CallOptions) =>
  apiClient<void>(taskStatusPath(taskId, status), {
    method: "PATCH",
    signal: opts?.signal,
    timeoutMs: opts?.timeoutMs,
    allowEmpty: true,
    fallbackError: "Failed to update task status",
  });

export const updateSubTaskStatus = (taskSubInstance_id: string, status: TaskStatus, opts?: CallOptions) =>
  apiClient<void>(subTaskStatusPath(taskSubInstance_id, status), {
    method: "PATCH",
    signal: opts?.signal,
    timeoutMs: opts?.timeoutMs,
    allowEmpty: true,
    fallbackError: "Failed to update subtask status",
  });

export const createSubTaskApi = (payload: CreateSubTaskDraft) =>
  apiClient("/tasks/createSubTask", {
    method: "POST",
    body: payload,
    requestSchema: CreateSubTaskRequestSchema,
    fallbackError: "Failed to create subtask",
  });

/**
 * FEAT-09: assign a task in a project to its owner or a member, or `null` to unassign. The response
 * row is not read: the caller refetches the lists (`tasksInvalidationsFor`).
 */
export const setTaskAssignee = (taskId: string, assigneeId: string | null) =>
  apiClient(taskAssigneePath(taskId), {
    method: "PATCH",
    body: { assignee_id: assigneeId },
    requestSchema: SetTaskAssigneeRequestSchema,
    expect: "none",
    fallbackError: "Failed to change the assignee",
  });

/** FEAT-30: saves the description unless someone changed it since `base`; then it answers with their text. */
export const saveTaskDescription = (taskId: string, body: SaveDescriptionRequest) =>
  apiClient(taskDescriptionPath(taskId), {
    method: "PUT",
    body,
    requestSchema: SaveDescriptionRequestSchema,
    schema: SavedDescriptionSchema,
    fallbackError: "Failed to save the description",
  });

/** FEAT-30: tells the others on the project that I am editing the description, or stopped. */
export const sendDescriptionEditing = (taskId: string, editing: boolean) =>
  apiClient(taskDescriptionEditingPath(taskId), {
    method: "POST",
    body: { editing },
    expect: "none",
    fallbackError: "Failed to say you are editing",
  });

/** FEAT-25: the task's repeat rule and how far it is; an older backend answers 404. */
export const getTaskRepeat = (taskId: string) =>
  apiClient(taskRepeatPath(taskId), { schema: TaskRepeatSchema, fallbackError: "Failed to load how the task repeats" });

/** FEAT-25: a new schedule from a day on, or `rrule: null` to stop repeating (its creator or the project owner). */
export const setTaskRepeat = (taskId: string, body: UpdateRepeatRequest) =>
  apiClient(taskRepeatPath(taskId), {
    method: "PATCH",
    body,
    requestSchema: UpdateRepeatRequestSchema,
    schema: TaskRepeatSchema,
    fallbackError: "Failed to change how the task repeats",
  });

/**
 * FEAT-15 boards: put a task on `body.projectId`'s board, right after `beforeId` (the card above it), else
 * right before `afterId`, else at the top. Moving to another board is the same call (creator only; the BE
 * clears the assignee then).
 */
export const moveTask = (taskId: string, body: MoveTaskRequest, asUser?: string) =>
  apiClient(taskPositionPath(taskId), {
    method: "PATCH",
    body,
    asUser,
    requestSchema: MoveTaskRequestSchema,
    schema: MovedTaskSchema,
    fallbackError: "Failed to move the task",
  });
