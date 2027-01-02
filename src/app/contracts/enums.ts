/**
 * FE literals for the backend contract. TypeScript needs them as literal
 * types, so they live here and a test (`__tests__/api-contract.test.ts`)
 * compares them with the vendored `api-contract.json` (a copy of the BE
 * export; refresh it with `pnpm contract:sync`).
 */
export const TASK_PRIORITIES = ["Low", "Medium", "High"] as const;
export const TASK_STATUSES = ["Pending", "Complete", "Overdue"] as const;
export const NEW_TASK_STATUSES = ["Pending", "Complete"] as const;
export const REPEAT_EVERY = ["Day", "Week", "Month"] as const;
export const WEEKDAYS = [
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
  "Sunday",
] as const;
/** The mode (`users.theme`). RD-1: `system` follows the device; null = light. */
export const THEMES = ["light", "dark", "system"] as const;
/** RD-1: the theme family (`users.appTheme`); null = classic. */
export const APP_THEMES = ["classic", "calm", "field"] as const;
/** FEAT-10: the Pomodoro timer styles. A user without one (null) sees the dial. */
export const POMODORO_STYLES = ["dial", "ticket", "horizon"] as const;
export const BOOLEAN_STRINGS = ["true", "false"] as const;
// FEAT-09: `assignment` ("<user> assigned you <task>"). A type the FE does not list is dropped from the
// bell, never fatal (see NotificationsPageSchema).
// R4 (RB-2): `focusFinished`, `dailySummary`, `projectProgress` and `info`, made by the server's schedule.
export const NOTIFICATION_TYPES = [
  "achievement",
  "milestone",
  "streak",
  "levelUp",
  "reward",
  "taskDue",
  "assignment",
  "focusFinished",
  "dailySummary",
  "projectProgress",
  // FEAT-29: "Sam commented on <task>", "Ana mentioned you on <task>".
  "comment",
  "mention",
  // FEAT-32: "<task> is ready to start".
  "ready",
  "info",
] as const;
/** R4: `GET /notifications?filter=`. */
export const NOTIFICATION_FILTERS = ["all", "unread"] as const;
/** R3 (RB-1): a project's status. New projects are always `active`. */
export const PROJECT_STATUSES = ["active", "finished", "archived"] as const;
/** R3: the viewer's role on a project summary. */
export const PROJECT_ROLES = ["owner", "member"] as const;
export const NOTIFICATION_ACTION_TYPES = ["acknowledge", "complete", "claim"] as const;

export type TaskPriority = (typeof TASK_PRIORITIES)[number];
export type TaskStatus = (typeof TASK_STATUSES)[number];
export type NewTaskStatus = (typeof NEW_TASK_STATUSES)[number];
export type RepeatEvery = (typeof REPEAT_EVERY)[number];
export type Weekday = (typeof WEEKDAYS)[number];
export type Theme = (typeof THEMES)[number];
export type AppTheme = (typeof APP_THEMES)[number];
export type PomodoroStyle = (typeof POMODORO_STYLES)[number];
export type NotificationType = (typeof NOTIFICATION_TYPES)[number];
export type ProjectStatus = (typeof PROJECT_STATUSES)[number];
export type ProjectRole = (typeof PROJECT_ROLES)[number];
export type NotificationFilter = (typeof NOTIFICATION_FILTERS)[number];
export type NotificationActionType = (typeof NOTIFICATION_ACTION_TYPES)[number];
export type BooleanString = (typeof BOOLEAN_STRINGS)[number];

/** Narrow an arbitrary string to a member of a literal list, or undefined. */
export function narrow<T extends string>(list: readonly T[], value: unknown): T | undefined {
  return typeof value === "string" && (list as readonly string[]).includes(value) ? (value as T) : undefined;
}

// FEAT-07 personal access tokens (plan 38a §B).
export const API_TOKEN_STATUSES = ["active", "expired", "revoked"] as const;
/** The expiry choices besides "no expiry" (null). */
export const API_TOKEN_EXPIRY_DAYS = [30, 90, 365] as const;
export type ApiTokenStatus = (typeof API_TOKEN_STATUSES)[number];
export type ApiTokenExpiryDays = (typeof API_TOKEN_EXPIRY_DAYS)[number];

// FEAT-15 boards (BE `API_CONTRACT.boards`, `dashboardModes`).
/** `users.dashboardMode`; null = never chosen = legacy. */
export const DASHBOARD_MODES = ["legacy", "bulletin"] as const;
export const BOARD_SORTS = ["manual", "due", "priority"] as const;
/** FEAT-23 how a task list is sorted. */
export const SORT_FIELDS = ["due", "priority", "title", "newest", "manual"] as const;
export const SORT_DIRS = ["asc", "desc"] as const;
export const SORT_ORDER_MAX = 2000;
/** FEAT-26 tags: contract `tags`. New tags take `TAG_NEW_COLORS` in order. */
export const TAG_COLORS = ["red", "orange", "yellow", "green", "teal", "blue", "purple", "gray"] as const;
export const TAG_NEW_COLORS = ["orange", "teal", "purple", "blue", "green", "red", "yellow", "gray"] as const;
export const TAG_MATCHES = ["all", "any"] as const;
export const TAG_NAME_MAX = 30;
export const TAGS_PER_TASK = 10;
export type TagColor = (typeof TAG_COLORS)[number];
export type TagMatch = (typeof TAG_MATCHES)[number];

/** FEAT-29 comments on a task: contract `comments`. */
export const COMMENT_FILTERS = ["all", "comments"] as const;
export const COMMENT_SCOPES = ["series", "day"] as const;
export const COMMENT_MAX = 2000;
export const COMMENT_PAGE = 20;
export const COMMENT_PAGE_MAX = 100;
export type CommentFilter = (typeof COMMENT_FILTERS)[number];
export type CommentScope = (typeof COMMENT_SCOPES)[number];

/** FEAT-27 the table: contract `tableViews`. `TABLE_COLUMNS` is the usual order. */
export const TABLE_STATUSES = ["open", "done", "all"] as const;
export const TABLE_DUES = ["overdue", "today", "week", "none"] as const;
export const TABLE_GROUPS = ["none", "project", "priority", "due"] as const;
export const TABLE_COLUMNS = ["done", "star", "title", "project", "priority", "due", "tags", "assignee", "subtasks", "repeat", "comments", "description", "files", "after"] as const;
export const TABLE_HIDDEN_BY_DEFAULT = ["comments", "description", "files", "after"] as const;
export const TABLE_ALWAYS_SHOWN = ["done", "title"] as const;
export const TABLE_SORT_FIELDS = ["title", "project", "priority", "due", "tags", "assignee", "subtasks", "repeat"] as const;
export const TABLE_PROJECTS_MAX = 200;
export const TABLE_WIDTH_MIN = 60;
export const TABLE_WIDTH_MAX = 800;
export type TableStatus = (typeof TABLE_STATUSES)[number];
export type TableDue = (typeof TABLE_DUES)[number];
export type TableGroup = (typeof TABLE_GROUPS)[number];
export type TableColumn = (typeof TABLE_COLUMNS)[number];
export type TableSortField = (typeof TABLE_SORT_FIELDS)[number];

export type SortField = (typeof SORT_FIELDS)[number];
export type SortDir = (typeof SORT_DIRS)[number];
export const BOARD_STATUS_FILTERS = ["Pending", "Overdue", "Complete"] as const;
export const BOARD_DUE_FILTERS = ["overdue", "today", "week", "none"] as const;
export const BOARD_ASSIGNEE_FILTERS = ["anyone", "me"] as const;
/** The longest saved board search. */
export const BOARD_QUERY_MAX = 100;
export type DashboardMode = (typeof DASHBOARD_MODES)[number];
export type BoardSort = (typeof BOARD_SORTS)[number];
export type BoardStatusFilter = (typeof BOARD_STATUS_FILTERS)[number];
export type BoardDueFilter = (typeof BOARD_DUE_FILTERS)[number];
export type BoardAssigneeFilter = (typeof BOARD_ASSIGNEE_FILTERS)[number];
