import { z } from "zod";
import { CommentFileSchema, FileSummarySchema } from "./fileRows";
import { LinkSummarySchema } from "./linkRows";
import { API_TOKEN_RULES, ApiDate, Count, DateOnly, NullableText, OptionalText } from "./common";
import {
  COMMENT_FILTERS,
  API_TOKEN_STATUSES,
  BOARD_ASSIGNEE_FILTERS,
  BOARD_DUE_FILTERS,
  SORT_DIRS,
  SORT_FIELDS,
  TAG_COLORS,
  TABLE_COLUMNS,
  TABLE_DUES,
  TABLE_GROUPS,
  TABLE_SORT_FIELDS,
  TABLE_STATUSES,
  TAG_MATCHES,
  BOARD_SORTS,
  BOARD_STATUS_FILTERS,
  DASHBOARD_MODES,
  NOTIFICATION_ACTION_TYPES,
  NOTIFICATION_TYPES,
  PROJECT_ROLES,
  PROJECT_STATUSES,
  TASK_PRIORITIES,
  TASK_STATUSES,
} from "./enums";
import { ShortcutsSchema } from "./shortcuts";

/**
 * Response schemas, derived field by field from the backend entities and the
 * service mappings. A nullable column (key always sent) is `.nullable()`,
 * never `.optional()`. Endpoint-specific shapes get their own schema. Extra
 * keys are stripped, so a backend addition is not a break. The inferred types
 * are the OUTPUT types: null text becomes "" for display, and update mappers
 * turn "" back into null.
 */

export const SubTaskSchema = z.object({
  id: z.string(),
  taskSubInstance_id: z.string(),
  title: z.string(),
  status: z.enum(TASK_STATUSES),
  due_date: ApiDate.nullable(),
  createdAt: ApiDate,
  updatedAt: ApiDate,
});
export type SubTask = z.infer<typeof SubTaskSchema>;

/**
 * FEAT-09 shared-task fields, on every task row. `.default()` keeps a row from a backend without
 * them (the release window, old fixtures) parsing: unassigned, and deletable as before, since the
 * old backend only ever returned your own tasks. `can_delete` always comes from the server.
 */
const sharedTaskFields = {
  creator_username: z.string().nullable().default(null),
  assignee_id: z.string().nullable().default(null),
  assignee_username: z.string().nullable().default(null),
  can_delete: z.boolean().default(true),
  /** R3 (RB-1): when the task was marked Complete; null while open. Defaulted for an older backend. */
  completedAt: ApiDate.nullable().default(null),
  /** FEAT-22: my own star (a repeating task's star is its series'). Defaulted for an older backend. */
  starred: z.boolean().default(false),
  starredAt: ApiDate.nullable().default(null),
  /** FEAT-26: the ids of my own tags on it (a repeating task's are its series'). Defaulted for an older backend. */
  tags: z.array(z.string()).default([]),
  /** FEAT-29: how many comments, how many new to me, and the one to show (the newest, or a new one that mentions me). */
  comments: z.lazy(() => CommentSummarySchema).nullable().default(null),
  /** FEAT-31: how many files, how many images, and the first image; null without any. */
  files: FileSummarySchema.nullable().default(null),
  /** FEAT-32: what it comes after and before; null without links. */
  links: LinkSummarySchema.nullable().default(null),
  /** FEAT-33: its first day; null: one day, the due date. Defaulted for an older backend. */
  start_date: ApiDate.nullable().default(null),
};

/** FEAT-29 comments on a task. */
export const CommentMentionSchema = z.object({ user_id: z.string(), username: z.string() });
export type CommentMention = z.infer<typeof CommentMentionSchema>;

export const CommentSummarySchema = z.object({
  count: z.number().int(),
  unread: z.number().int(),
  last: z.object({
    id: z.string(),
    user_id: z.string(),
    username: z.string(),
    /** Its first 200 characters. */
    body: z.string(),
    mentions: z.array(CommentMentionSchema),
    created_at: ApiDate,
    /** FEAT-31: how many files are with it. */
    files: z.number().int().default(0),
  }),
});
export type CommentSummary = z.infer<typeof CommentSummarySchema>;

export const TaskCommentSchema = z.object({
  id: z.string(),
  user_id: z.string(),
  username: z.string(),
  body: z.string(),
  mentions: z.array(CommentMentionSchema),
  created_at: ApiDate,
  edited_at: ApiDate.nullable(),
  previous_body: z.string().nullable(),
  /** On one day of a repeating task only. */
  day_only: z.boolean(),
  /** Written while nobody else was on the project: only I ever see it. */
  private: z.boolean(),
  unread: z.boolean(),
  files: z.array(CommentFileSchema).default([]),
});
export type TaskComment = z.infer<typeof TaskCommentSchema>;

/** One change to the task. `kind` is open: a kind this page doesn't know is left out of the timeline. */
export const TaskActivitySchema = z.object({
  id: z.string(),
  kind: z.string(),
  user_id: z.string().nullable(),
  username: z.string().nullable(),
  from: z.unknown(),
  to: z.unknown(),
  created_at: ApiDate,
});
export type TaskActivity = z.infer<typeof TaskActivitySchema>;

export const CommentPersonSchema = z.object({ user_id: z.string(), username: z.string(), role: z.enum(PROJECT_ROLES) });
export type CommentPerson = z.infer<typeof CommentPersonSchema>;

/** `GET /task-comments/task/:task_id`: the newest comments (oldest first) and, on the first page, the task's history. */
export const TaskTimelineSchema = z.object({
  task: z.object({
    task_id: z.string(),
    title: z.string(),
    project_id: z.string().nullable(),
    project_title: z.string().nullable(),
    template_id: z.string().nullable(),
    occurrence_date: z.string().nullable(),
    people: z.array(CommentPersonSchema),
  }),
  filter: z.enum(COMMENT_FILTERS).catch("all"),
  total: z.number().int(),
  earlier: z.number().int(),
  comments: z.array(TaskCommentSchema),
  activity: z.array(TaskActivitySchema),
});
export type TaskTimeline = z.infer<typeof TaskTimelineSchema>;

/** getTasksByUser (envelope). project_id is null for tasks without a project. */
export const TaskListItemSchema = z.object({
  id: z.string(), // a uuid since OPS-04 (BUG-05)
  task_id: z.string(),
  title: z.string(),
  description: NullableText,
  priority: z.enum(TASK_PRIORITIES),
  status: z.enum(TASK_STATUSES),
  due_date: ApiDate.nullable(),
  createdAt: ApiDate,
  updatedAt: ApiDate,
  deletedAt: ApiDate.nullable(),
  user_id: z.string(),
  project_id: z.string().nullable(),
  project_title: z.string().nullable(),
  template_id: z.string().nullable(),
  subInstances: z.array(SubTaskSchema),
  ...sharedTaskFields,
  /** Set when the project is someone else's (FEAT-09): "in <project> · <owner>". */
  project_owner_username: z.string().nullable().default(null),
});
export type TaskListItem = z.infer<typeof TaskListItemSchema>;

/** getTasksByProj (raw array). Always has project_id; no user/template/subtask fields. */
/**
 * BUG-10: `getTasksByProj?repeats=series` sends one row per repeating task (today's copy, else the next one)
 * with this block. Dates are the owner's local `YYYY-MM-DD`. `missed` = open copies of the last 7 days.
 */
export const RepeatInfoSchema = z.object({
  template_id: z.string(),
  every: z.enum(["Day", "Week", "Month"]),
  days: z.array(z.string()).nullable().default(null),
  month_day: z.number().int().nullable().default(null),
  occurrence_date: z.string(),
  due_today: z.boolean(),
  done_today: z.boolean(),
  next_date: z.string().nullable(),
  missed: z.array(z.object({ task_id: z.string(), date: z.string() })).default([]),
  /** FEAT-25: the whole rule (`every`, `days` and `month_day` are its nearest old words); null from an older backend. */
  rrule: z.string().nullable().default(null),
  /** FEAT-25: "3 of 6" of a rule that ends after N times. */
  progress: z.object({ done: z.number().int(), total: z.number().int() }).nullable().default(null),
});
export type RepeatInfo = z.infer<typeof RepeatInfoSchema>;

/** FEAT-25 `GET` and `PATCH /tasks/:task_id/repeat`. A one-off task has no template, rule or start. */
export const TaskRepeatSchema = z.object({
  template_id: z.string().nullable(),
  rrule: z.string().nullable(),
  start: z.string().nullable(),
  /** The copy's own day, in the owner's time zone (its `due_date` can read as another day on this device). */
  date: z.string().nullable(),
  /** Copies done so far, and those that count towards "after N times". */
  done: z.number().int(),
  counted: z.number().int(),
  /** The earliest day a changed schedule can start. */
  min_start: z.string(),
  can_edit: z.boolean(),
});
export type TaskRepeat = z.infer<typeof TaskRepeatSchema>;

export const ProjectTaskSchema = z.object({
  id: z.string(), // a uuid since OPS-04 (BUG-05)
  task_id: z.string(),
  title: z.string(),
  description: NullableText,
  priority: z.enum(TASK_PRIORITIES),
  status: z.enum(TASK_STATUSES),
  due_date: ApiDate.nullable(),
  createdAt: ApiDate,
  updatedAt: ApiDate,
  deletedAt: ApiDate.nullable(),
  project_id: z.string(),
  /** The creator (FEAT-09); members see other people's tasks here. */
  user_id: z.string().optional(),
  ...sharedTaskFields,
  /** FEAT-15 boards: the manual order key (base-62, compare as plain strings); null = not ordered yet (top, newest first). */
  position: z.string().nullable().default(null),
  /** FEAT-15 boards: the subtasks, for the card's "1/4". Defaulted for an older backend. */
  subInstances: z.array(SubTaskSchema).default([]),
  /** BUG-10: the series rows only (with `repeats=series`); null on every other row and from an older backend. */
  template_id: z.string().nullable().default(null),
  repeat: RepeatInfoSchema.nullable().default(null),
});
export type ProjectTask = z.infer<typeof ProjectTaskSchema>;

/** FEAT-22 `GET /tasks/starred`: the user-list row, plus `repeat` on a repeating series (one row per series). */
export const StarredTaskSchema = TaskListItemSchema.extend({ repeat: RepeatInfoSchema.nullable().default(null) });
export type StarredTask = z.infer<typeof StarredTaskSchema>;

/** FEAT-22 `PATCH /tasks/:task_id/star`. */
export const StarResultSchema = z.object({
  task_id: z.string(),
  template_id: z.string().nullable(),
  starred: z.boolean(),
  starredAt: ApiDate.nullable(),
});

/** FEAT-30: `saved` false means someone else's text is there now: nothing was written, and this is that text. */
export const SavedDescriptionSchema = z.object({
  saved: z.boolean(),
  description: NullableText,
  by: z.string().nullable(),
});
export type SavedDescription = z.infer<typeof SavedDescriptionSchema>;

/** FEAT-23 `GET /tasks/sorts`: one list's sort and my manual order of it (top first). */
export const ListSortSchema = z.object({
  list: z.string(),
  field: z.enum(SORT_FIELDS),
  dir: z.enum(SORT_DIRS),
  order: z.array(z.string()),
});
export type ListSort = z.infer<typeof ListSortSchema>;

/** FEAT-26 `GET /tags`: my tags (`count` = tasks not finished, a series once) and the tag filter of each list. */
export const TagSchema = z.object({
  id: z.string(),
  name: z.string(),
  color: z.enum(TAG_COLORS).catch("gray"),
  count: Count.default(0),
});
export type Tag = z.infer<typeof TagSchema>;

export const TagFilterSchema = z.object({
  list: z.string(),
  tags: z.array(z.string()),
  match: z.enum(TAG_MATCHES),
});
export type TagFilter = z.infer<typeof TagFilterSchema>;

/** FEAT-27 `GET` and `PUT /table-views`: how I left one table (`all` or `project:<id>`). `sort` null is the manual order. */
export const TableViewSchema = z.object({
  list: z.string(),
  filters: z.object({
    status: z.enum(TABLE_STATUSES),
    priority: z.array(z.enum(TASK_PRIORITIES)),
    due: z.array(z.enum(TABLE_DUES)),
    /** Project ids; `none` is a task without a project. */
    projects: z.array(z.string()),
    tags: z.array(z.string()),
    match: z.enum(TAG_MATCHES),
  }),
  group: z.enum(TABLE_GROUPS),
  sort: z.object({ field: z.enum(TABLE_SORT_FIELDS), dir: z.enum(SORT_DIRS) }).nullable(),
  columns: z.array(z.object({ id: z.enum(TABLE_COLUMNS), width: z.number().int().nullable(), hidden: z.boolean() })),
});
export type TableView = z.infer<typeof TableViewSchema>;

export const TagsSchema = z.object({ tags: z.array(TagSchema), filters: z.array(TagFilterSchema) });
export type Tags = z.infer<typeof TagsSchema>;

/** FEAT-26 `PUT /tasks/:task_id/tags`. */
export const TaskTagsResultSchema = z.object({
  task_id: z.string(),
  template_id: z.string().nullable(),
  tags: z.array(z.string()),
});

const projectColumns = {
  id: z.number(),
  project_id: z.string(),
  title: NullableText,
  description: NullableText,
  color: NullableText,
  colorLabel: NullableText,
  due_date: ApiDate.nullable(),
  createdAt: ApiDate,
  updatedAt: ApiDate,
  deletedAt: ApiDate.nullable(),
  user_id: z.string(),
};

/** projects/getAll/:id (SanitizedProject): entity columns plus counts. */
export const ProjectListItemSchema = z.object({
  ...projectColumns,
  task_count: Count,
  task_completed: Count,
});
export type ProjectListItem = z.infer<typeof ProjectListItemSchema>;

/** projects/:id: the entity, without counts. */
export const ProjectSchema = z.object(projectColumns);
export type Project = z.infer<typeof ProjectSchema>;

// ------------------------------------------------------- R3 project progress (RB-1)

/** The open task a projects-list row shows as "Next: …" (earliest due, nulls last, then oldest). */
export const NextTaskSchema = z.object({
  task_id: z.string(),
  title: z.string(),
  due_date: ApiDate.nullable(),
});
export type NextTask = z.infer<typeof NextTaskSchema>;

/**
 * GET /projects/overview: one row per project. `total`/`done` count everyone's tasks; `focusMinutes` is
 * the viewer's own (all time). `owner_username` is sent on shared rows only.
 */
export const ProjectOverviewRowSchema = z.object({
  project_id: z.string(),
  title: NullableText,
  description: NullableText,
  color: NullableText,
  colorLabel: NullableText,
  due_date: ApiDate.nullable(),
  createdAt: ApiDate,
  status: z.enum(PROJECT_STATUSES),
  finishedAt: ApiDate.nullable(),
  total: Count,
  done: Count,
  nextTask: NextTaskSchema.nullable(),
  focusMinutes: Count,
  /** Shared rows only; null when the owner's account has no username. */
  owner_username: z.string().nullable().optional(),
});
export type ProjectOverviewRow = z.infer<typeof ProjectOverviewRowSchema>;

/** GET /projects/overview?tz=: my projects (every status), the shared ones, counts and this week. */
export const ProjectsOverviewSchema = z.object({
  projects: ProjectOverviewRowSchema.array(),
  shared: ProjectOverviewRowSchema.array(),
  counts: z.object({ active: Count, finished: Count, archived: Count, finishedThisMonth: Count }),
  week: z.object({ tasksDone: Count, focusMinutes: Count }),
});
export type ProjectsOverview = z.infer<typeof ProjectsOverviewSchema>;

/** GET /projects/:id/summary?tz=: the row plus the viewer's role, counts and their own focus numbers. */
export const ProjectSummarySchema = ProjectOverviewRowSchema.extend({
  role: z.enum(PROJECT_ROLES),
  owner_username: z.string().nullable(),
  open: Count,
  sessions: Count,
  lastWorkedAt: ApiDate.nullable(),
  taskSessions: z.record(z.string(), Count),
});
export type ProjectSummary = z.infer<typeof ProjectSummarySchema>;

/** POST /focus-sessions (201 new, 200 when the clientId was already stored). */
export const FocusSessionSchema = z.object({
  id: z.string(),
  clientId: z.string(),
  minutes: Count,
  taskId: z.string().nullable(),
  projectId: z.string().nullable(),
  endedAt: ApiDate,
});
export type FocusSession = z.infer<typeof FocusSessionSchema>;

/** user/get/:id (raw): the entity minus password. */
export const UserSchema = z.object({
  id: z.number(),
  user_id: z.string(),
  fullname: z.string(),
  username: z.string(),
  email: z.string(),
  tier: z.string(),
  theme: OptionalText,
  enableNotifications: OptionalText,
  soundFx: OptionalText,
  // FEAT-10: optional too, so a user row from before 47a (no such key) still parses.
  pomodoroStyle: OptionalText.optional(),
  // RD-1: the theme family (null = classic). Optional too, for a row from before 51a.
  appTheme: OptionalText.optional(),
  role: z.string().nullable(),
  status: z.string().nullable(),
  createdAt: ApiDate,
  updatedAt: ApiDate,
  deletedAt: ApiDate.nullable(),
  premiumExpiry: ApiDate.nullable(),
  lastLoginAt: ApiDate.nullable(),
  loginAttempts: z.number().nullable(),
});
export type UserRecord = z.infer<typeof UserSchema>;

export const DashboardDataSchema = z.object({
  all_tasks: Count,
  pending_tasks: Count,
  complete_tasks: Count,
  all_projects: Count,
});
export type DashboardData = z.infer<typeof DashboardDataSchema>;

export const TrendPointSchema = z.object({
  date: DateOnly,
  day: z.string(),
  completed: Count,
});
export type TrendPoint = z.infer<typeof TrendPointSchema>;

export const DistributionSchema = z.object({
  title: z.string(),
  value: Count,
  fill: z.string(),
});
export type Distribution = z.infer<typeof DistributionSchema>;

/** UX-07: task-distribution/:user_id/months, the local months (1-12) with a count. */
export const DistributionMonthsSchema = z.number().int().min(1).max(12).array();

export const HeatmapCellSchema = z.object({
  date: DateOnly,
  value: Count,
});
export type HeatmapCell = z.infer<typeof HeatmapCellSchema>;

/**
 * R6 (BE R6a): the streak gains `longest`, `isLongest`, `newMilestoneToday` and `nextMilestone`. Each new field has a
 * default, so an older BE's `{ count }` still parses during the release gap (`longest` then equals `count`).
 */
export const StreakSchema = z
  .object({
    count: Count,
    longest: Count.optional(),
    isLongest: z.boolean().default(false),
    newMilestoneToday: z.boolean().default(false),
    nextMilestone: z.number().int().positive().nullable().default(null),
  })
  .transform((s) => ({ ...s, longest: s.longest ?? s.count }));
export type Streak = z.infer<typeof StreakSchema>;

/** R6 (BE R6a §2a): today's wins in the asked zone. `doneToday` is newest first. */
export const TodayDoneSchema = z.object({
  task_id: z.string(),
  title: z.string(),
  completedAt: ApiDate,
});
/**
 * RD-5 (BE RD-5a §1): my tasks due today (local) and not done, by due date then title. `recurring` (the task has a
 * template) gets no "Move to tomorrow": tomorrow has its own instance.
 */
export const TodayLeftSchema = z.object({
  task_id: z.string(),
  title: z.string(),
  due_date: ApiDate,
  recurring: z.boolean().default(false),
});
export type TodayLeft = z.infer<typeof TodayLeftSchema>;
export const TodaySchema = z.object({
  date: DateOnly,
  doneToday: TodayDoneSchema.array(),
  doneCount: Count,
  plannedCount: Count,
  /** RD-5: defaults to none, so an R6a response without it still parses. */
  leftToday: TodayLeftSchema.array().default([]),
});
export type Today = z.infer<typeof TodaySchema>;

/** R6 (BE R6a §2b): one month in the asked zone. `days` lists only days with a count above 0. */
export const MonthDaySchema = z.object({ date: DateOnly, count: Count });
export const MonthSchema = z.object({
  month: z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/, "Expected YYYY-MM"),
  days: MonthDaySchema.array(),
  total: Count,
  activeDays: Count,
  bestDay: MonthDaySchema.nullable(),
});
export type Month = z.infer<typeof MonthSchema>;

/** "YYYY-MM". */
export const MonthKey = z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/, "Expected YYYY-MM");

/**
 * RD-5 (BE RD-5a §2) `GET /review/month/:user_id?month=&tz=`: R6a's month plus the month in review's numbers.
 * `daysInMonth` is the days so far for the current month. `projects` is by count with the `null` row (no project)
 * last, uncapped; `awards` are oldest first, each with its label.
 */
export const ReviewProjectSchema = z.object({
  project_id: z.string().nullable(),
  name: z.string().nullable(),
  count: Count,
});
export const ReviewAwardSchema = z.object({ key: z.string(), label: z.string(), earnedAt: ApiDate });
export const ReviewMonthSchema = z.object({
  month: MonthKey,
  daysInMonth: z.number().int().min(1).max(31),
  days: MonthDaySchema.array(),
  total: Count,
  activeDays: Count,
  bestDay: MonthDaySchema.nullable(),
  longestRun: Count,
  previous: z.object({ month: MonthKey, total: Count }),
  projects: ReviewProjectSchema.array(),
  awards: ReviewAwardSchema.array(),
});
export type ReviewProject = z.infer<typeof ReviewProjectSchema>;
export type ReviewMonth = z.infer<typeof ReviewMonthSchema>;

/**
 * One notification. R4 (RB-2): `actionTarget` is the row's link. It is only a hint: the FE links a row only when
 * the target is one of its own routes (`notificationHref`). Defaults to null, so an older response still parses.
 */
export const NotificationSchema = z.object({
  notif_id: z.string(),
  type: z.enum(NOTIFICATION_TYPES),
  title: z.string(),
  message: NullableText,
  read: z.boolean(),
  actionType: z.enum(NOTIFICATION_ACTION_TYPES).nullable(),
  actionTarget: z.string().nullable().default(null),
  createdAt: ApiDate,
});
export type Notification = z.infer<typeof NotificationSchema>;

let warnedUnknownType = false;

/**
 * Drops rows whose `type` this FE does not know (a newer backend, or the minutes between the BE and
 * FE releases), warning once. A row with a known type that is otherwise malformed still fails.
 */
export function dropUnknownNotificationTypes(rows: unknown[]): unknown[] {
  return rows.filter((row) => {
    const type = typeof row === "object" && row !== null ? (row as { type?: unknown }).type : undefined;
    if (typeof type !== "string" || (NOTIFICATION_TYPES as readonly string[]).includes(type)) return true;
    if (!warnedUnknownType) {
      warnedUnknownType = true;
      console.warn("[notifications] dropped a row with an unknown type");
    }
    return false;
  });
}

/** GET /notifications (envelope data). */
export const NotificationsPageSchema = z.object({
  items: z.array(z.unknown()).transform(dropUnknownNotificationTypes).pipe(NotificationSchema.array()),
  unread_count: Count,
  next_cursor: z.string().nullable(),
});
export type NotificationsPage = z.infer<typeof NotificationsPageSchema>;

/**
 * R4 (RB-2) `GET /users/me/preferences`: the in-app notification switches, the weekly recap (stored only: the FE
 * hides it until email works), the zone the server schedules in, and when the password last changed.
 */
export const NotificationPreferencesSchema = z.object({
  notifyTaskReminders: z.boolean(),
  notifyFocusFinished: z.boolean(),
  notifyDailySummary: z.boolean(),
  notifyWeeklyRecap: z.boolean(),
  timeZone: z.string().nullable(),
  passwordChangedAt: ApiDate.nullable(),
  createdAt: ApiDate,
  /** RD-5 (BE RD-5a §3): the month ("YYYY-MM", user's zone) the month card was last opened or dismissed in. */
  monthReviewSeen: MonthKey.nullable().default(null),
  /** FEAT-15: "legacy" or "bulletin"; null = never chosen (Legacy). The bulletin layout is kept when switching back. */
  dashboardMode: z.enum(DASHBOARD_MODES).nullable().default(null),
  /** Null = the default keys, everything on. */
  shortcuts: ShortcutsSchema.nullable().default(null),
});
export type NotificationPreferences = z.infer<typeof NotificationPreferencesSchema>;

// ------------------------------------------------- recovery codes (FEAT-12, BE 68a §3)

/** `GET /users/me/recovery-codes`: how many codes are left. Never the codes. `createdAt` is null with no set. */
export const RecoveryCodesStatusSchema = z.object({
  total: Count,
  remaining: Count,
  createdAt: ApiDate.nullable(),
});
export type RecoveryCodesStatus = z.infer<typeof RecoveryCodesStatusSchema>;

/** `POST /users/me/recovery-codes`: the only time codes leave the server. Never cached, logged or stored. */
export const CreatedRecoveryCodesSchema = z.object({
  codes: z.array(z.string().min(1).max(32)).length(10),
  createdAt: ApiDate,
});
export type CreatedRecoveryCodes = z.infer<typeof CreatedRecoveryCodesSchema>;

/** `POST /auth/recover` (through the BFF): how many unused codes the account still has. */
export const RecoverResultSchema = z.object({ remaining: Count });
export type RecoverResult = z.infer<typeof RecoverResultSchema>;

// ------------------------------------------------- email reset (FEAT-02, BE 69a §3)

/** `GET /auth/password-reset`: whether the BE can send reset emails (Brevo key and sender both set). */
export const PasswordResetStatusSchema = z.object({ emailEnabled: z.boolean() });
export type PasswordResetStatus = z.infer<typeof PasswordResetStatusSchema>;

/** `POST /auth/password-reset/confirm` (through the BFF): `data` is an empty object. */
export const PasswordResetConfirmedSchema = z.object({});
export type PasswordResetConfirmed = z.infer<typeof PasswordResetConfirmedSchema>;

// --------------------------------------------------------- email verification (FEAT-13, BE FEAT-13a)

/** `GET /users/me/email-verification`: whether the signed-in account confirmed its email. */
export const EmailVerificationStatusSchema = z.object({ verified: z.boolean(), emailEnabled: z.boolean() });
export type EmailVerificationStatus = z.infer<typeof EmailVerificationStatusSchema>;

/** `POST /auth/verify-email` (through the BFF) and `POST /users/me/email-verification/resend`. */
export const EmailVerifiedSchema = z.object({ alreadyVerified: z.boolean() });
export type EmailVerified = z.infer<typeof EmailVerifiedSchema>;

// --------------------------------------------- sign in with Google, Discord or Facebook (FEAT-04b/04c/04d, BE FEAT-04a/04c)

const SocialProviderSchema = z.enum(["google", "discord", "facebook"]);

/** `GET /auth/social/providers`: the providers the BE has keys for. An unknown name is dropped. */
export const SocialProvidersSchema = z.object({
  providers: z.array(z.string()).transform((list) =>
    list.filter((p): p is z.infer<typeof SocialProviderSchema> => SocialProviderSchema.safeParse(p).success)
  ),
});
export type SocialProviders = z.infer<typeof SocialProvidersSchema>;

/** The BFF `POST /api/auth/social/start`: where to send the browser. */
export const SocialStartedSchema = z.object({ url: z.string().url() });
export type SocialStarted = z.infer<typeof SocialStartedSchema>;

/** `GET /users/me/identities` (and the disconnect answer): the connected sign-ins. */
export const ConnectedIdentitySchema = z.object({
  provider: SocialProviderSchema,
  email: z.string().nullable(),
  connectedAt: z.string(),
});
export type ConnectedIdentity = z.infer<typeof ConnectedIdentitySchema>;
export const IdentitiesSchema = z.object({
  items: z.array(z.unknown()).transform((items) =>
    items.flatMap((i) => {
      const r = ConnectedIdentitySchema.safeParse(i);
      return r.success ? [r.data] : [];
    })
  ),
  providers: SocialProvidersSchema.shape.providers,
  hasPassword: z.boolean(),
});
export type Identities = z.infer<typeof IdentitiesSchema>;

// ------------------------------------------------------------------- chat (FEAT-05)

/** A person in a project's chat: the owner or a member. */
export const ChatMemberSchema = z.object({
  user_id: z.string(),
  username: z.string(),
  fullname: NullableText,
});
export type ChatMember = z.infer<typeof ChatMemberSchema>;

/** GET /chat/projects/:id/members: the owner apart from the members. */
export const ChatMembersSchema = z.object({
  owner: ChatMemberSchema,
  members: ChatMemberSchema.array(),
});
export type ChatMembers = z.infer<typeof ChatMembersSchema>;

/** GET /chat/shared-projects: projects someone else owns and shared with me. */
export const SharedProjectSchema = z.object({
  project_id: z.string(),
  title: NullableText,
  color: NullableText,
  owner_username: z.string(),
});
export type SharedProject = z.infer<typeof SharedProjectSchema>;

/** One chat message, the same shape over REST and in a socket event. */
export const ChatMessageSchema = z.object({
  id: z.string(),
  project_id: z.string(),
  user_id: z.string(),
  username: z.string(),
  body: z.string(),
  created_at: ApiDate,
});
export type ChatMessage = z.infer<typeof ChatMessageSchema>;

/** GET /chat/projects/:id/messages (envelope data): newest first, opaque cursor. */
export const ChatMessagesPageSchema = z.object({
  items: ChatMessageSchema.array(),
  next_cursor: z.string().nullable(),
});
export type ChatMessagesPage = z.infer<typeof ChatMessagesPageSchema>;

/**
 * GET /chat/unread (FEAT-08): only projects with unread messages are listed. Each count is
 * capped at 100 by the server (the UI shows "99+"); `total` is the sum of the capped counts.
 */
export const ChatUnreadSchema = z.object({
  items: z.object({ project_id: z.string(), unread_count: Count }).array(),
  total: Count,
});
export type ChatUnread = z.infer<typeof ChatUnreadSchema>;

/** PUT /chat/projects/:id/read: the read point after the write (it never moves back). */
export const ChatReadSchema = z.object({
  project_id: z.string(),
  last_read_at: ApiDate,
});
export type ChatRead = z.infer<typeof ChatReadSchema>;

/**
 * Server-to-client frames on /chat/ws, all `{ type, data }`. Only the frames the
 * app acts on are listed; `joined`, `left` and anything unknown fail the parse
 * and are ignored.
 */
export const ChatSocketEventSchema = z.discriminatedUnion("type", [
  z.object({ type: z.literal("ready"), data: z.object({ user_id: z.string() }) }),
  z.object({ type: z.literal("message.created"), data: ChatMessageSchema }),
  z.object({ type: z.literal("message.deleted"), data: z.object({ id: z.string(), project_id: z.string() }) }),
  /** This user was removed from the project (or left in another tab). */
  z.object({ type: z.literal("removed"), data: z.object({ project_id: z.string() }) }),
  z.object({
    type: z.literal("error"),
    data: z.object({ code: z.string(), project_id: z.string().optional() }),
  }),
]);
export type ChatSocketEvent = z.infer<typeof ChatSocketEventSchema>;

// ------------------------------------------------------- API tokens (FEAT-07)

/**
 * One personal access token as listed by GET /tokens. Never a secret or a hash: an unknown key
 * (say a `token` the backend sent by mistake) is stripped here, so it cannot reach the cache.
 */
export const ApiTokenSchema = z.object({
  id: z.string(),
  name: z.string(),
  prefix: z.string(),
  created_at: ApiDate,
  last_used_at: ApiDate.nullable(),
  expires_at: ApiDate.nullable(),
  revoked_at: ApiDate.nullable(),
  status: z.enum(API_TOKEN_STATUSES),
});
export type ApiToken = z.infer<typeof ApiTokenSchema>;

export const ApiTokenListSchema = ApiTokenSchema.array();
export type ApiTokenList = z.infer<typeof ApiTokenListSchema>;

/** The full token: `gid_pat_<prefix>_<secret>`, base62 and base64url characters only. */
export const ApiTokenSecret = z
  .string()
  .regex(new RegExp(`^${API_TOKEN_RULES.prefix}[A-Za-z0-9]+_[A-Za-z0-9_-]+$`), "Expected a gid_pat_ token");

/** POST /tokens: the list item plus the secret. The only time the secret leaves the server. */
export const CreatedApiTokenSchema = ApiTokenSchema.extend({ token: ApiTokenSecret });
export type CreatedApiToken = z.infer<typeof CreatedApiTokenSchema>;

// ------------------------------------------- OAuth connector consent (FEAT-07d)

/**
 * GET /oauth/authorize/check: what the consent page shows. Display only: the decision re-sends
 * the raw parameters and the backend validates them again.
 * - `ok`: show the consent screen.
 * - `redirect`: the request is wrong but the client is known, so the backend built the error
 *   redirect (`error=` and `state` already in it).
 * - `fatal`: unknown app or an unregistered `redirect_uri`. Show the error page, never redirect.
 */
export const OAuthCheckOkSchema = z.object({
  outcome: z.literal("ok"),
  client_name: z.string(),
  redirect_host: z.string(),
  loopback_only: z.boolean(),
  scopes: z.array(z.string()),
});
export const OAuthCheckResultSchema = z.discriminatedUnion("outcome", [
  OAuthCheckOkSchema,
  z.object({ outcome: z.literal("redirect"), error: z.string(), redirect_to: z.string() }),
  z.object({ outcome: z.literal("fatal"), error: z.string() }),
]);
export type OAuthCheckOk = z.infer<typeof OAuthCheckOkSchema>;
export type OAuthCheckResult = z.infer<typeof OAuthCheckResultSchema>;

/** POST /oauth/authorize (through the FE BFF): where the browser goes next. */
export const OAuthDecisionResultSchema = z.object({ redirect_to: z.string().min(1) });
export type OAuthDecisionResult = z.infer<typeof OAuthDecisionResultSchema>;

/** GET /oauth/grants: one connected app. Never a token or a hash; unknown keys are stripped. */
export const OAuthGrantSchema = z.object({
  id: z.string(),
  client_name: z.string(),
  redirect_host: z.string(),
  created_at: ApiDate,
  last_used_at: ApiDate.nullable(),
});
export type OAuthGrant = z.infer<typeof OAuthGrantSchema>;

export const OAuthGrantListSchema = OAuthGrantSchema.array();
export type OAuthGrantList = z.infer<typeof OAuthGrantListSchema>;

// ------------------------------------------------------- FEAT-15 boards

/** `PATCH /tasks/:task_id/position`: the moved task's new place. */
export const MovedTaskSchema = z.object({
  task_id: z.string(),
  /** Null, with `position`, once the task is in no project (FEAT-28). */
  project_id: z.string().nullable(),
  position: z.string().nullable(),
  assignee_id: z.string().nullable(),
});
export type MovedTask = z.infer<typeof MovedTaskSchema>;

/** One board's saved filter set (per user). Every list empty and q "" means no filter. */
export const BoardFilterSetSchema = z.object({
  status: z.array(z.enum(BOARD_STATUS_FILTERS)).default([]),
  priority: z.array(z.enum(TASK_PRIORITIES)).default([]),
  due: z.array(z.enum(BOARD_DUE_FILTERS)).default([]),
  assignee: z.enum(BOARD_ASSIGNEE_FILTERS).default("anyone"),
  q: z.string().default(""),
});
export type BoardFilterSet = z.infer<typeof BoardFilterSetSchema>;

/** `GET|PUT /projects/:project_id/filters`. */
export const BoardFiltersSchema = z.object({
  filters: BoardFilterSetSchema,
  sort: z.enum(BOARD_SORTS).default("manual"),
});
export type BoardFilters = z.infer<typeof BoardFiltersSchema>;

/**
 * FEAT-20 (BE FEAT-20a) `GET /search?q=&limit=`: my tasks (shared projects included, a repeating series once) and
 * my projects (owned or shared) whose title or description holds every word, best title match first.
 */
export const SearchTaskSchema = z.object({
  task_id: z.string(),
  title: z.string(),
  status: z.enum(TASK_STATUSES),
  priority: z.enum(TASK_PRIORITIES).nullable(),
  due_date: ApiDate.nullable(),
  project_id: z.string().nullable(),
  project_title: z.string().nullable(),
  project_color: z.string().nullable(),
  template_id: z.string().nullable(),
});
export const SearchProjectSchema = z.object({
  project_id: z.string(),
  title: z.string(),
  color: z.string().nullable(),
  status: z.enum(PROJECT_STATUSES),
  shared: z.boolean(),
});
export const SearchResultSchema = z.object({
  query: z.string(),
  tasks: SearchTaskSchema.array(),
  projects: SearchProjectSchema.array(),
});
export type SearchTask = z.infer<typeof SearchTaskSchema>;
export type SearchProject = z.infer<typeof SearchProjectSchema>;
export type SearchResult = z.infer<typeof SearchResultSchema>;
