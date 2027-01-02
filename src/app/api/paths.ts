import { apiPath } from "@/lib/apiClient";
import type { TaskStatus } from "@/app/contracts/enums";

// Pure path builders, checked against the vendored contract's `routes` by
// contracts/__tests__/routes.test.ts. Values are passed raw: apiPath encodes each once.
export const taskStatusPath = (taskId: string, status: TaskStatus) =>
  apiPath`/tasks/update-task-status/${taskId}/status/${status}`;

export const subTaskStatusPath = (taskSubInstanceId: string, status: TaskStatus) =>
  apiPath`/tasks/update-subtask-status/${taskSubInstanceId}/status/${status}`;

export const notificationsListPath = () => "/notifications";

export const notificationReadPath = (notifId: string) => apiPath`/notifications/${notifId}/read`;

export const notificationsReadAllPath = () => "/notifications/read-all";

// FEAT-05 chat: its own `/chat` prefix, so nothing collides with `/projects/:project_id`.
export const chatMembersPath = (projectId: string) => apiPath`/chat/projects/${projectId}/members`;

export const chatMemberPath = (projectId: string, userId: string) =>
  apiPath`/chat/projects/${projectId}/members/${userId}`;

export const chatSharedProjectsPath = () => "/chat/shared-projects";

export const chatMessagesPath = (projectId: string) => apiPath`/chat/projects/${projectId}/messages`;

// FEAT-08 unread counts and the read point.
export const chatUnreadPath = () => "/chat/unread";

export const chatReadPath = (projectId: string) => apiPath`/chat/projects/${projectId}/read`;

export const chatMessagePath = (projectId: string, messageId: string) =>
  apiPath`/chat/projects/${projectId}/messages/${messageId}`;

// FEAT-07 personal access tokens (website only: the JWT, never a token, authorizes these).
export const apiTokensPath = () => "/tokens";

export const apiTokenPath = (tokenId: string) => apiPath`/tokens/${tokenId}`;

// FEAT-07d OAuth connector consent and "Connected apps" (website only: the JWT authorizes these).
export const oauthAuthorizeCheckPath = () => "/oauth/authorize/check";

export const oauthAuthorizePath = () => "/oauth/authorize";

export const oauthGrantsPath = () => "/oauth/grants";

export const oauthGrantPath = (grantId: string) => apiPath`/oauth/grants/${grantId}`;

// FEAT-09 shared tasks: set or clear a task's assignee.
export const taskAssigneePath = (taskId: string) => apiPath`/tasks/${taskId}/assignee`;

// FEAT-30 rich descriptions: saved with a check, and who is editing one.
export const taskDescriptionPath = (taskId: string) => apiPath`/tasks/${taskId}/description`;

export const taskDescriptionEditingPath = (taskId: string) => apiPath`/tasks/${taskId}/description/editing`;

export const projectDescriptionPath = (projectId: string) => apiPath`/projects/${projectId}/description`;

// FEAT-22 stars: my star on a task, and every unfinished task I starred (`?tz=`).
export const taskStarPath = (taskId: string) => apiPath`/tasks/${taskId}/star`;

export const tasksStarredPath = () => "/tasks/starred";

// FEAT-23: my sort of each task list (GET all, PUT one).
export const taskSortsPath = () => "/tasks/sorts";

// FEAT-27: how I left each table (GET all, PUT one).
export const tableViewsPath = () => "/table-views";

// FEAT-29: the comments and history of a task, one comment, and my "All / Comments only".
export const taskCommentsPath = (taskId: string) => apiPath`/task-comments/task/${taskId}`;

export const taskCommentsReadPath = (taskId: string) => apiPath`/task-comments/task/${taskId}/read`;

export const taskCommentPath = (id: string) => apiPath`/task-comments/${id}`;

export const taskCommentRestorePath = (id: string) => apiPath`/task-comments/${id}/restore`;

export const commentFilterPath = () => "/task-comments/filter";

// FEAT-31: a task's files, one file, where its bytes are (the website's server only), and all of mine.
export const taskFilesPath = (taskId: string) => apiPath`/task-files/task/${taskId}`;

export const taskFilePath = (id: string) => apiPath`/task-files/${id}`;

export const taskFileSourcePath = (id: string) => apiPath`/task-files/${id}/source`;

export const myFilesPath = () => "/task-files";

// FEAT-26: my tags on a task, my tags and their list filters, and one tag.
export const taskTagsPath = (taskId: string) => apiPath`/tasks/${taskId}/tags`;

export const tagsPath = () => "/tags";

export const tagFiltersPath = () => "/tags/filters";

export const tagPath = (tagId: string) => apiPath`/tags/${tagId}`;

export const tagMergePath = (tagId: string) => apiPath`/tags/${tagId}/merge`;

export const tagTasksPath = (tagId: string) => apiPath`/tags/${tagId}/tasks`;

// FEAT-15 boards: a task's place on a board (same call moves it to another board), and my saved board filters.
/** FEAT-25: how one task repeats. */
export const taskRepeatPath = (taskId: string) => apiPath`/tasks/${taskId}/repeat`;

export const taskPositionPath = (taskId: string) => apiPath`/tasks/${taskId}/position`;

export const boardFiltersPath = (projectId: string) => apiPath`/projects/${projectId}/filters`;

// R3 (RB-1): project status, the projects overview and summary, focus sessions.
export const projectPath = (projectId: string) => apiPath`/projects/${projectId}`;

export const projectsOverviewPath = () => "/projects/overview";

export const projectSummaryPath = (projectId: string) => apiPath`/projects/${projectId}/summary`;

export const focusSessionsPath = () => "/focus-sessions";

// R6 (BE R6a): the Today page's analytics on local days (`?tz=`).
export const streakPath = (userId: string) => apiPath`/tasks/streak/${userId}`;

// UX-07: the months of a year whose task distribution has a count (`?year=&tz=`).
export const distributionMonthsPath = (userId: string) => apiPath`/tasks/task-distribution/${userId}/months`;

export const todayPath = (userId: string) => apiPath`/tasks/today/${userId}`;

export const monthPath = (userId: string) => apiPath`/tasks/month/${userId}`;

// RD-5 (BE RD-5a §2): the month in review ("My month"), on local days (`?month=&tz=`).
export const reviewMonthPath = (userId: string) => apiPath`/review/month/${userId}`;

// R4 (RB-2): the signed-in user's own settings. `me` is the token's user; no id in the path.
export const preferencesPath = () => "/users/me/preferences";

export const changePasswordPath = () => "/users/me/password";

export const deleteAccountPath = () => "/users/me/delete";

// FEAT-12 (BE 68a §3): the signed-in user's recovery codes (GET the count, POST a new set). `/auth/recover` is
// called only by the BFF route `/api/auth/recover`.
export const recoveryCodesPath = () => "/users/me/recovery-codes";

export const recoverPath = () => "/auth/recover";

// FEAT-02 (BE 69a §3): reset by email. The status is read by the forgot page's server component; request and
// confirm are called only by the BFF routes `/api/auth/password-reset/request` and `/confirm`.
export const passwordResetPath = () => "/auth/password-reset";
export const passwordResetRequestPath = () => "/auth/password-reset/request";
export const passwordResetConfirmPath = () => "/auth/password-reset/confirm";

// FEAT-13 email verification: status and resend for the signed-in user; the confirm is called only by the BFF
// route `/api/auth/verify-email`.
export const emailVerificationPath = () => "/users/me/email-verification";
export const emailVerificationResendPath = () => "/users/me/email-verification/resend";
export const verifyEmailPath = () => "/auth/verify-email";

// FEAT-04b/04d sign in with Google or Discord: the providers list is public; the connections are the signed-in
// user's own. Start and callback go through the BFF routes `/api/auth/social/start` and `/callback`.
export const socialProvidersPath = () => "/auth/social/providers";
/** Called only by the BFF routes (`social/start`, `social/callback`). */
export const socialStartPath = (provider: string) => apiPath`/auth/social/${provider}/start`;
export const socialCallbackPath = (provider: string) => apiPath`/auth/social/${provider}/callback`;
export const identitiesPath = () => "/users/me/identities";
export const identityStartPath = (provider: string) => apiPath`/users/me/identities/${provider}/start`;
export const identityCallbackPath = (provider: string) => apiPath`/users/me/identities/${provider}/callback`;
export const identityPath = (provider: string) => apiPath`/users/me/identities/${provider}`;
/** Delete an account with no password by signing in with its provider (BFF routes only). */
export const accountDeleteSocialStartPath = (provider: string) => apiPath`/users/me/delete/${provider}/start`;
export const accountDeleteSocialPath = (provider: string) => apiPath`/users/me/delete/${provider}`;

// FEAT-06: send feedback as the signed-in user.
export const feedbackPath = () => "/feedback";

// FEAT-16 bulletin: my saved dashboard layout, and the sticker and background images I uploaded.
export const dashboardLayoutPath = () => "/dashboard/layout";

export const uploadsPath = () => "/uploads";

export const uploadPath = (uploadId: string) => apiPath`/uploads/${uploadId}`;

// OPS-11: the daily storage sweep asks which bulletin files a record still uses (server only, internal secret).
export const uploadsReferencedPath = () => "/internal/uploads/referenced";

// FEAT-21 the trash: my deleted tasks, repeating tasks and projects; restore or delete for good.
export const trashPath = () => "/trash";
export const trashRestorePath = (trashId: string) => apiPath`/trash/${trashId}/restore`;
export const trashItemPath = (trashId: string) => apiPath`/trash/${trashId}`;
/** The daily cron's 30-day purge (server only, internal secret). */
export const trashPurgePath = () => "/internal/trash/purge";

// ANL-01 admin analytics (server only, internal secret, after the Payload admin check). Aggregates only.
export const analyticsPath = (kind: "growth" | "engagement" | "health" | "feedback") => `/internal/analytics/${kind}`;
/** The daily cron's rollup into daily_stats (server only, internal secret). */
export const analyticsRollupPath = () => "/internal/analytics/rollup";
/** Marks one feedback read (server only, internal secret). */
export const analyticsFeedbackReadPath = (id: string) => apiPath`/internal/analytics/feedback/${id}/read`;

// FEAT-32: what comes after what. Each a POST.
export const taskLinksPath = () => "/task-links";
export const taskLinksRemovePath = () => "/task-links/remove";
export const taskLinksRestorePath = () => "/task-links/restore";
/** The tasks the picker offers, and which would make a circle. */
export const taskLinkChoicesPath = () => "/task-links/choices";

// FEAT-20 (BE FEAT-20a): global search over my tasks and projects (`?q=&limit=`).
export const searchPath = () => "/search";
