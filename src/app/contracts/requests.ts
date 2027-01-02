import { z } from "zod";
import { REF_PATTERN } from "./analytics";
import { API_TOKEN_RULES, ApiDate, LIMITS, PATTERNS } from "./common";
import {
  API_TOKEN_EXPIRY_DAYS,
  BOOLEAN_STRINGS,
  COMMENT_MAX,
  COMMENT_SCOPES,
  NEW_TASK_STATUSES,
  POMODORO_STYLES,
  PROJECT_STATUSES,
  APP_THEMES,
  BOARD_ASSIGNEE_FILTERS,
  BOARD_DUE_FILTERS,
  BOARD_QUERY_MAX,
  SORT_DIRS,
  SORT_FIELDS,
  TAG_COLORS,
  TAG_MATCHES,
  TAG_NAME_MAX,
  TAGS_PER_TASK,
  SORT_ORDER_MAX,
  BOARD_SORTS,
  BOARD_STATUS_FILTERS,
  DASHBOARD_MODES,
  REPEAT_EVERY,
  TASK_PRIORITIES,
  TASK_STATUSES,
  THEMES,
  WEEKDAYS,
} from "./enums";
import { ShortcutsSchema } from "./shortcuts";

const title = z.string().min(LIMITS.titleMin).max(LIMITS.titleMax);
const description = z.string().max(LIMITS.descriptionMax);

export const CreateUserRequestSchema = z.object({
  fullname: z.string().min(LIMITS.fullnameMin).max(LIMITS.fullnameMax),
  username: z.string().min(LIMITS.usernameMin).max(LIMITS.usernameMax).regex(new RegExp(PATTERNS.username)),
  email: z.string().email(),
  password: z.string().min(LIMITS.passwordMin).max(LIMITS.passwordMax).regex(new RegExp(PATTERNS.password)),
  /** ANL-01: the campaign tag kept by `lib/signupRef.ts` (counted in admin analytics only). */
  ref: z.string().regex(new RegExp(REF_PATTERN)).optional(),
  campaign: z.string().regex(new RegExp(REF_PATTERN)).optional(),
});
export type CreateUserRequest = z.infer<typeof CreateUserRequestSchema>;

export const UpdateUserRequestSchema = z.object({
  fullname: CreateUserRequestSchema.shape.fullname.optional(),
  username: CreateUserRequestSchema.shape.username.optional(),
  // R4: no password here. The BE answers 400 to it; the change-password form has its own route.
  enableNotifications: z.enum(BOOLEAN_STRINGS).optional(),
  theme: z.enum(THEMES).optional(),
  soundFx: z.enum(BOOLEAN_STRINGS).optional(),
  /** FEAT-10: saved on its own by the Profile picker, never by the Profile form. */
  pomodoroStyle: z.enum(POMODORO_STYLES).optional(),
  /** RD-1: saved on its own by the Appearance card, with `theme` (the mode). */
  appTheme: z.enum(APP_THEMES).optional(),
});
export type UpdateUserRequest = z.infer<typeof UpdateUserRequestSchema>;

/** R4 (RB-2) `PATCH /users/me/preferences`: any subset; never the identity fields. */
export const UpdatePreferencesRequestSchema = z.object({
  notifyTaskReminders: z.boolean().optional(),
  notifyFocusFinished: z.boolean().optional(),
  notifyDailySummary: z.boolean().optional(),
  notifyWeeklyRecap: z.boolean().optional(),
  timeZone: z.string().min(1).max(64).optional(),
  /** RD-5 (BE RD-5a §3): never after the current month in the stored zone (the BE says 400). */
  monthReviewSeen: z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/).optional(),
  /** FEAT-15: the Legacy/Bulletin switch. Switching keeps the saved bulletin layout. */
  dashboardMode: z.enum(DASHBOARD_MODES).optional(),
  /** FEAT-34: the whole set at once; null = the defaults. */
  shortcuts: ShortcutsSchema.nullable().optional(),
});
export type UpdatePreferencesRequest = z.infer<typeof UpdatePreferencesRequestSchema>;

/** R4 `POST /users/me/password`. The new password follows the signup rule. */
export const ChangePasswordRequestSchema = z.object({
  currentPassword: z.string().min(1),
  newPassword: CreateUserRequestSchema.shape.password,
});
export type ChangePasswordRequest = z.infer<typeof ChangePasswordRequestSchema>;

/** R4 `POST /users/me/delete`. */
export const DeleteAccountRequestSchema = z.object({ password: z.string().min(1) });

/** FEAT-12 (BE 68a §3) `POST /users/me/recovery-codes`: a new set of 10, which replaces the old one. */
export const CreateRecoveryCodesRequestSchema = z.object({ currentPassword: z.string().min(1) });
export type CreateRecoveryCodesRequest = z.infer<typeof CreateRecoveryCodesRequestSchema>;

/**
 * FEAT-12 `POST /auth/recover` (public). The browser posts it to the BFF `/api/auth/recover`, which forwards only
 * these three fields with the attested client IP. `code` goes as typed, trimmed: the BE normalises it (case,
 * spaces, dashes, ambiguous letters).
 */
export const RecoverRequestSchema = z.object({
  identifier: z.string().trim().min(1).max(200),
  code: z.string().trim().min(1).max(32),
  newPassword: CreateUserRequestSchema.shape.password,
});
export type RecoverRequest = z.infer<typeof RecoverRequestSchema>;

/**
 * FEAT-02 (BE 69a §3) `POST /auth/password-reset/request` (public): the browser posts it to the BFF
 * `/api/auth/password-reset/request`, which forwards only `email` with the attested client IP.
 */
export const PasswordResetRequestSchema = z.object({ email: z.string().trim().max(200).email() });
export type PasswordResetRequest = z.infer<typeof PasswordResetRequestSchema>;

/** The reset link's token: base64url, at most 64 characters (BE 69a §3). */
export const PasswordResetToken = z.string().regex(/^[A-Za-z0-9_-]{1,64}$/);

/** FEAT-02 `POST /auth/password-reset/confirm` (public, through the BFF `/api/auth/password-reset/confirm`). */
export const PasswordResetConfirmSchema = z.object({
  token: PasswordResetToken,
  newPassword: CreateUserRequestSchema.shape.password,
});
export type PasswordResetConfirm = z.infer<typeof PasswordResetConfirmSchema>;

/** FEAT-13 `POST /auth/verify-email` (public, through the BFF `/api/auth/verify-email`): the link's token only. */
export const VerifyEmailRequestSchema = z.object({ token: PasswordResetToken });
export type VerifyEmailRequest = z.infer<typeof VerifyEmailRequestSchema>;
export type DeleteAccountRequest = z.infer<typeof DeleteAccountRequestSchema>;

/** No user_id: the backend takes the owner from the token. */
export const CreateProjectRequestSchema = z.object({
  title,
  description: description.optional(),
  color: z.string().regex(/^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/),
  colorLabel: z.string().max(LIMITS.colorLabelMax),
  due_date: ApiDate.optional(),
});
export type CreateProjectRequest = z.infer<typeof CreateProjectRequestSchema>;

export const UpdateProjectRequestSchema = z.object({
  title: title.optional(),
  description: description.nullable().optional(),
  color: CreateProjectRequestSchema.shape.color.optional(),
  colorLabel: CreateProjectRequestSchema.shape.colorLabel.optional(),
  due_date: ApiDate.nullable().optional(),
});
export type UpdateProjectRequest = z.infer<typeof UpdateProjectRequestSchema>;

/** R3: PATCH /projects/:id with only the status (owner only; the BE sets or clears finishedAt). */
export const SetProjectStatusRequestSchema = z.object({ status: z.enum(PROJECT_STATUSES) });
export type SetProjectStatusRequest = z.infer<typeof SetProjectStatusRequestSchema>;

/** R3: POST /focus-sessions. The project comes from the task on the server, never from here. */
export const CreateFocusSessionRequestSchema = z.object({
  clientId: z.uuid(),
  startedAt: ApiDate,
  endedAt: ApiDate,
  minutes: z.number().int().min(1).max(180),
  taskId: z.string().min(1).optional(),
});
export type CreateFocusSessionRequest = z.infer<typeof CreateFocusSessionRequestSchema>;

/** A local calendar day. */
const CalendarDay = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);

export const CreateTaskRequestSchema = z
  .object({
    project_id: z.string().min(1).optional(),
    title,
    description: description.optional(),
    priority: z.enum(TASK_PRIORITIES),
    status: z.enum(NEW_TASK_STATUSES),
    isRecurring: z.boolean(),
    /** FEAT-25: how it repeats. The four fields below say the same to a backend from before it, where they can. */
    repeat: z.object({ rrule: z.string().min(1).max(200), start: CalendarDay }).optional(),
    repeat_every: z.enum(REPEAT_EVERY).optional(),
    repeat_days: z.array(z.enum(WEEKDAYS)).optional(),
    start_date: ApiDate.optional(),
    end_date: ApiDate.optional(),
    due_date: ApiDate.optional(),
    /** FEAT-09: the owner or a member of `project_id`. Never on a task without a project or a recurring one. */
    assignee_id: z.string().min(1).optional(),
    /** FEAT-26: my tags by name; a name that is no tag yet becomes one. */
    tags: z.array(z.string().min(1).max(TAG_NAME_MAX)).max(TAGS_PER_TASK).optional(),
  })
  .superRefine((v, ctx) => {
    if (v.assignee_id !== undefined && !v.project_id) {
      ctx.addIssue({ code: "custom", path: ["assignee_id"], message: "Only a task in a project can be assigned" });
    }
    if (v.assignee_id !== undefined && v.isRecurring) {
      ctx.addIssue({ code: "custom", path: ["assignee_id"], message: "Each repeat starts unassigned" });
    }
    if (!v.isRecurring || v.repeat) return;
    if (!v.repeat_every) ctx.addIssue({ code: "custom", path: ["repeat_every"], message: "Repeat every is required" });
    if (!v.start_date) ctx.addIssue({ code: "custom", path: ["start_date"], message: "Start date is required" });
    if (v.repeat_every === "Week") {
      const days = v.repeat_days ?? [];
      if (days.length === 0) ctx.addIssue({ code: "custom", path: ["repeat_days"], message: "Select at least one day" });
      if (new Set(days).size !== days.length) ctx.addIssue({ code: "custom", path: ["repeat_days"], message: "Days must be unique" });
    }
    if (v.start_date && v.end_date && Date.parse(v.end_date) < Date.parse(v.start_date)) {
      ctx.addIssue({ code: "custom", path: ["end_date"], message: "End date must not be before start date" });
    }
  });
export type CreateTaskRequest = z.infer<typeof CreateTaskRequestSchema>;

/** FEAT-25 `PATCH /tasks/:task_id/repeat`: the new schedule, for the days from `start` on; rrule null stops it. */
export const UpdateRepeatRequestSchema = z.object({
  rrule: z.string().min(1).max(200).nullable(),
  start: CalendarDay.optional(),
});
export type UpdateRepeatRequest = z.infer<typeof UpdateRepeatRequestSchema>;

export const UpdateTaskRequestSchema = z.object({
  title: title.optional(),
  description: description.nullable().optional(),
  priority: z.enum(TASK_PRIORITIES).optional(),
  status: z.enum(TASK_STATUSES).optional(),
  due_date: ApiDate.nullable().optional(),
  /** FEAT-33: on or before the due date; null makes it one day again. */
  start_date: ApiDate.nullable().optional(),
});
export type UpdateTaskRequest = z.infer<typeof UpdateTaskRequestSchema>;

/** PATCH /tasks/:task_id/assignee (FEAT-09): a member or the owner, or null to unassign. */
export const SetTaskAssigneeRequestSchema = z.object({
  assignee_id: z.string().min(1).nullable(),
});
export type SetTaskAssigneeRequest = z.infer<typeof SetTaskAssigneeRequestSchema>;

/** FEAT-22 `PATCH /tasks/:task_id/star`. */
export const StarTaskRequestSchema = z.object({
  starred: z.boolean(),
});
export type StarTaskRequest = z.infer<typeof StarTaskRequestSchema>;

/** FEAT-30 `PUT /tasks|projects/:id/description`: `base` is the text the edit started from. */
export const SaveDescriptionRequestSchema = z.object({
  description: description.nullable(),
  base: z.string().nullable(),
});
export type SaveDescriptionRequest = z.infer<typeof SaveDescriptionRequestSchema>;

/** FEAT-26 `PUT /tasks/:task_id/tags`: replaces my tags on the task, by name. */
export const SetTaskTagsRequestSchema = z.object({
  tags: z.array(z.string().min(1).max(TAG_NAME_MAX)).max(TAGS_PER_TASK),
});

/** FEAT-26 `PUT /tags/filters`: an empty `tags` clears the list's filter. */
export const SaveTagFilterRequestSchema = z.object({
  list: z.string().min(1),
  tags: z.array(z.string()),
  match: z.enum(TAG_MATCHES),
});
export type SaveTagFilterRequest = z.infer<typeof SaveTagFilterRequestSchema>;

/** FEAT-26 `PATCH /tags/:id`. */
export const UpdateTagRequestSchema = z.object({
  name: z.string().min(1).max(TAG_NAME_MAX).optional(),
  color: z.enum(TAG_COLORS).optional(),
});
export type UpdateTagRequest = z.infer<typeof UpdateTagRequestSchema>;

/** FEAT-26 `POST /tags/:id/merge`: its tasks get `into`, and it is deleted. */
export const MergeTagRequestSchema = z.object({ into: z.string().min(1) });

/** FEAT-23 `PUT /tasks/sorts`. `order` replaces the list's manual order; left out, the saved one stays. */
export const SaveSortRequestSchema = z.object({
  list: z.string().min(1),
  field: z.enum(SORT_FIELDS),
  dir: z.enum(SORT_DIRS),
  order: z.array(z.string()).max(SORT_ORDER_MAX).optional(),
});
export type SaveSortRequest = z.infer<typeof SaveSortRequestSchema>;

/**
 * FEAT-15 `PATCH /tasks/:task_id/position`: land the task on `projectId`. `beforeId` = the card that ends up
 * just above it (wins when both are sent), `afterId` = the card just below; neither = the top of the board.
 */
export const MoveTaskRequestSchema = z.object({
  /** Null takes the task out of its project (FEAT-28). */
  projectId: z.string().min(1).max(100).nullable(),
  beforeId: z.string().min(1).max(100).optional(),
  afterId: z.string().min(1).max(100).optional(),
});
export type MoveTaskRequest = z.infer<typeof MoveTaskRequestSchema>;

/** FEAT-15 `PUT /projects/:project_id/filters`: the whole set replaces what was saved. */
export const PutBoardFiltersRequestSchema = z.object({
  filters: z.object({
    status: z.array(z.enum(BOARD_STATUS_FILTERS)),
    priority: z.array(z.enum(TASK_PRIORITIES)),
    due: z.array(z.enum(BOARD_DUE_FILTERS)),
    assignee: z.enum(BOARD_ASSIGNEE_FILTERS),
    q: z.string().max(BOARD_QUERY_MAX),
  }),
  sort: z.enum(BOARD_SORTS),
});
export type PutBoardFiltersRequest = z.infer<typeof PutBoardFiltersRequestSchema>;

export const CreateSubTaskRequestSchema = z.object({
  task_id: z.string().min(1),
  title,
  status: z.enum(NEW_TASK_STATUSES),
  due_date: ApiDate.optional(),
});
export type CreateSubTaskRequest = z.infer<typeof CreateSubTaskRequestSchema>;

// ------------------------------------------------------------------- chat (FEAT-05)

/** Exact username, the same rules as signup. */
export const AddChatMemberRequestSchema = z.object({
  username: z.string().trim().min(LIMITS.usernameMin).max(LIMITS.usernameMax).regex(new RegExp(PATTERNS.username)),
});
export type AddChatMemberRequest = z.infer<typeof AddChatMemberRequestSchema>;

/** Trimmed, 1 to LIMITS.chatMessageMax characters, no NUL (the BE SendMessageDto rules). */
export const SendChatMessageRequestSchema = z.object({
  body: z
    .string()
    .trim()
    .min(1)
    .max(LIMITS.chatMessageMax)
    // eslint-disable-next-line no-control-regex -- NUL is the character refused
    .regex(/^[^ ]*$/, "Message must not contain NUL characters"),
});
export type SendChatMessageRequest = z.infer<typeof SendChatMessageRequestSchema>;

/** PUT /chat/projects/:id/read (FEAT-08): read up to and including this message. */
export const MarkChatReadRequestSchema = z.object({
  message_id: z.string().min(1),
});
export type MarkChatReadRequest = z.infer<typeof MarkChatReadRequestSchema>;

// ------------------------------------------------------- API tokens (FEAT-07)

/** POST /tokens. `expires_in_days: null` means the token never expires. */
export const CreateApiTokenRequestSchema = z.object({
  name: z.string().trim().min(API_TOKEN_RULES.nameMin).max(API_TOKEN_RULES.nameMax),
  expires_in_days: z.literal(API_TOKEN_EXPIRY_DAYS).nullable(),
});
export type CreateApiTokenRequest = z.infer<typeof CreateApiTokenRequestSchema>;

// ------------------------------------------- OAuth connector consent (FEAT-07d)

/** A forwarded authorize parameter: present only if the client sent it, never empty-checked here. */
const oauthParam = z.string().max(2048);

/**
 * The authorize query parameters as the client sent them. The FE checks only their shape; the
 * backend re-validates every one on both the check and the decision (plan 40a).
 */
export const OAuthAuthorizeParamsSchema = z.object({
  response_type: oauthParam.optional(),
  client_id: oauthParam.min(1),
  redirect_uri: oauthParam.min(1),
  code_challenge: oauthParam.optional(),
  code_challenge_method: oauthParam.optional(),
  scope: oauthParam.optional(),
  state: oauthParam.optional(),
  resource: oauthParam.optional(),
});
export type OAuthAuthorizeParams = z.infer<typeof OAuthAuthorizeParamsSchema>;

export const OAUTH_DECISIONS = ["allow", "deny"] as const;
export type OAuthDecision = (typeof OAUTH_DECISIONS)[number];

/** POST /api/oauth/decision (the FE's own BFF route): the raw parameters and the user's answer. */
export const OAuthDecisionRequestSchema = z.object({
  params: OAuthAuthorizeParamsSchema,
  decision: z.enum(OAUTH_DECISIONS),
});
export type OAuthDecisionRequest = z.infer<typeof OAuthDecisionRequestSchema>;

// ------------------------------------------------------------ FEAT-29 comments

/** `PATCH /task-comments/:id`. `mentions` are user ids; the server keeps those on the project and in the text. */
export const EditCommentRequestSchema = z.object({
  body: z.string().trim().min(1).max(COMMENT_MAX),
  mentions: z.array(z.string()).max(20),
});
export type EditCommentRequest = z.infer<typeof EditCommentRequestSchema>;

/** `POST /task-comments/task/:task_id`. `id` is made here, so a retry can't post twice. */
export const AddCommentRequestSchema = EditCommentRequestSchema.extend({
  /** May be empty when files go with it. */
  body: z.string().trim().max(COMMENT_MAX),
  id: z.string().uuid(),
  scope: z.enum(COMMENT_SCOPES).optional(),
  /** FEAT-31: files already stored for it. */
  files: z.array(z.uuid()).max(10).optional(),
}).refine((c) => c.body !== "" || !!c.files?.length, { message: "Write something, or add a file." });
export type AddCommentRequest = z.infer<typeof AddCommentRequestSchema>;
