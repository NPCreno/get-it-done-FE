import { describe, expect, it } from "vitest";
import contract from "../api-contract.json";
import {
  chatMemberPath,
  chatMembersPath,
  chatMessagePath,
  chatMessagesPath,
  chatReadPath,
  chatSharedProjectsPath,
  chatUnreadPath,
  notificationReadPath,
  notificationsListPath,
  notificationsReadAllPath,
  subTaskStatusPath,
  taskStatusPath,
  apiTokenPath,
  apiTokensPath,
  oauthAuthorizeCheckPath,
  oauthAuthorizePath,
  oauthGrantPath,
  oauthGrantsPath,
  projectDescriptionPath,
  taskAssigneePath,
  taskDescriptionEditingPath,
  taskDescriptionPath,
  taskPositionPath,
  taskStarPath,
  tasksStarredPath,
  taskSortsPath,
  taskRepeatPath,
  tagFiltersPath,
  tagMergePath,
  tagPath,
  tagTasksPath,
  tableViewsPath,
  tagsPath,
  taskTagsPath,
  boardFiltersPath,
  projectPath,
  projectsOverviewPath,
  projectSummaryPath,
  focusSessionsPath,
  preferencesPath,
  changePasswordPath,
  deleteAccountPath,
  streakPath,
  distributionMonthsPath,
  todayPath,
  monthPath,
  reviewMonthPath,
  recoveryCodesPath,
  recoverPath,
  passwordResetConfirmPath,
  passwordResetPath,
  passwordResetRequestPath,
  emailVerificationPath,
  emailVerificationResendPath,
  verifyEmailPath,
  dashboardLayoutPath,
  uploadsPath,
  uploadPath,
  uploadsReferencedPath,
  trashPath,
  trashRestorePath,
  trashItemPath,
  trashPurgePath,
  commentFilterPath,
  taskCommentPath,
  taskCommentRestorePath,
  taskCommentsPath,
  taskCommentsReadPath,
  analyticsPath,
  analyticsRollupPath,
  analyticsFeedbackReadPath,
  socialProvidersPath,
  socialStartPath,
  socialCallbackPath,
  identitiesPath,
  identityStartPath,
  identityCallbackPath,
  identityPath,
  accountDeleteSocialStartPath,
  accountDeleteSocialPath,
  feedbackPath,
  myFilesPath,
  taskFilePath,
  taskFilesPath,
  taskLinkChoicesPath,
  taskLinksPath,
  taskLinksRemovePath,
  taskLinksRestorePath,
  taskFileSourcePath,
  searchPath,
} from "../../api/paths";

// One encodeURIComponent per :param, the same rule apiPath applies.
const fill = (template: string, values: Record<string, string>) =>
  template.replace(/:(\w+)/g, (_, name: string) => encodeURIComponent(values[name]));

const ID = "a/b c";
const ID_ENCODED = "a%2Fb%20c";

const builders: Record<string, { build: () => string; values: Record<string, string> }> = {
  taskStatus: {
    build: () => taskStatusPath(ID, "Complete"),
    values: { task_id: ID, status: "Complete" },
  },
  subTaskStatus: {
    build: () => subTaskStatusPath(ID, "Complete"),
    values: { taskSubInstance_id: ID, status: "Complete" },
  },
  taskStar: { build: () => taskStarPath(ID), values: { task_id: ID } },
  taskTags: { build: () => taskTagsPath(ID), values: { task_id: ID } },
  tags: { build: () => tagsPath(), values: {} },
  tableViews: { build: () => tableViewsPath(), values: {} },
  tableViewsUpdate: { build: () => tableViewsPath(), values: {} },
  tagFilters: { build: () => tagFiltersPath(), values: {} },
  tagUpdate: { build: () => tagPath(ID), values: { id: ID } },
  tagMerge: { build: () => tagMergePath(ID), values: { id: ID } },
  tagDelete: { build: () => tagPath(ID), values: { id: ID } },
  tagTasks: { build: () => tagTasksPath(ID), values: { id: ID } },
  taskSorts: { build: () => taskSortsPath(), values: {} },
  taskSortsUpdate: { build: () => taskSortsPath(), values: {} },
  tasksStarred: { build: () => tasksStarredPath(), values: {} },
  notificationsList: { build: () => notificationsListPath(), values: {} },
  notificationRead: { build: () => notificationReadPath(ID), values: { notif_id: ID } },
  notificationsReadAll: { build: () => notificationsReadAllPath(), values: {} },
  chatMembersList: { build: () => chatMembersPath(ID), values: { project_id: ID } },
  chatMemberAdd: { build: () => chatMembersPath(ID), values: { project_id: ID } },
  chatMemberRemove: { build: () => chatMemberPath(ID, "u/1"), values: { project_id: ID, user_id: "u/1" } },
  chatSharedProjects: { build: () => chatSharedProjectsPath(), values: {} },
  chatMessagesList: { build: () => chatMessagesPath(ID), values: { project_id: ID } },
  chatMessageSend: { build: () => chatMessagesPath(ID), values: { project_id: ID } },
  chatMessageDelete: { build: () => chatMessagePath(ID, "m 1"), values: { project_id: ID, id: "m 1" } },
  chatUnread: { build: () => chatUnreadPath(), values: {} },
  chatMarkRead: { build: () => chatReadPath(ID), values: { project_id: ID } },
  tokensList: { build: () => apiTokensPath(), values: {} },
  tokenCreate: { build: () => apiTokensPath(), values: {} },
  tokenRevoke: { build: () => apiTokenPath(ID), values: { id: ID } },
  // FEAT-07d OAuth consent and connected apps
  oauthAuthorizeCheck: { build: () => oauthAuthorizeCheckPath(), values: {} },
  oauthAuthorize: { build: () => oauthAuthorizePath(), values: {} },
  oauthGrantsList: { build: () => oauthGrantsPath(), values: {} },
  oauthGrantRevoke: { build: () => oauthGrantPath(ID), values: { id: ID } },
  // FEAT-09 shared tasks
  taskAssignee: { build: () => taskAssigneePath(ID), values: { task_id: ID } },
  // FEAT-30 rich descriptions
  taskDescription: { build: () => taskDescriptionPath(ID), values: { task_id: ID } },
  taskDescriptionEditing: { build: () => taskDescriptionEditingPath(ID), values: { task_id: ID } },
  projectDescription: { build: () => projectDescriptionPath(ID), values: { project_id: ID } },
  // FEAT-15 boards
  taskRepeat: { build: () => taskRepeatPath(ID), values: { task_id: ID } },
  taskPosition: { build: () => taskPositionPath(ID), values: { task_id: ID } },
  boardFilters: { build: () => boardFiltersPath(ID), values: { project_id: ID } },
  boardFiltersUpdate: { build: () => boardFiltersPath(ID), values: { project_id: ID } },
  // R3 (RB-1)
  projectUpdate: { build: () => projectPath(ID), values: { project_id: ID } },
  projectsOverview: { build: () => projectsOverviewPath(), values: {} },
  projectSummary: { build: () => projectSummaryPath(ID), values: { project_id: ID } },
  focusSessionCreate: { build: () => focusSessionsPath(), values: {} },
  // R4 (RB-2): the signed-in user's own settings.
  accountPreferences: { build: () => preferencesPath(), values: {} },
  accountPreferencesUpdate: { build: () => preferencesPath(), values: {} },
  accountPassword: { build: () => changePasswordPath(), values: {} },
  accountDelete: { build: () => deleteAccountPath(), values: {} },
  // R6 (BE R6a)
  tasksStreak: { build: () => streakPath(ID), values: { user_id: ID } },
  // UX-07
  tasksDistributionMonths: { build: () => distributionMonthsPath(ID), values: { user_id: ID } },
  tasksToday: { build: () => todayPath(ID), values: { user_id: ID } },
  tasksMonth: { build: () => monthPath(ID), values: { user_id: ID } },
  // RD-5 (BE RD-5a)
  reviewMonth: { build: () => reviewMonthPath(ID), values: { user_id: ID } },
  // FEAT-12 (BE 68a)
  accountRecoveryCodes: { build: () => recoveryCodesPath(), values: {} },
  accountRecoveryCodesCreate: { build: () => recoveryCodesPath(), values: {} },
  authRecover: { build: () => recoverPath(), values: {} },
  authPasswordReset: { build: () => passwordResetPath(), values: {} },
  authPasswordResetRequest: { build: () => passwordResetRequestPath(), values: {} },
  authPasswordResetConfirm: { build: () => passwordResetConfirmPath(), values: {} },
  // FEAT-13 email verification
  accountEmailVerification: { build: () => emailVerificationPath(), values: {} },
  accountEmailVerificationResend: { build: () => emailVerificationResendPath(), values: {} },
  authVerifyEmail: { build: () => verifyEmailPath(), values: {} },
  socialProviders: { build: () => socialProvidersPath(), values: {} },
  socialStart: { build: () => socialStartPath(ID), values: { provider: ID } },
  socialCallback: { build: () => socialCallbackPath(ID), values: { provider: ID } },
  identitiesList: { build: () => identitiesPath(), values: {} },
  identityStart: { build: () => identityStartPath(ID), values: { provider: ID } },
  identityCallback: { build: () => identityCallbackPath(ID), values: { provider: ID } },
  identityRemove: { build: () => identityPath(ID), values: { provider: ID } },
  accountDeleteSocialStart: { build: () => accountDeleteSocialStartPath(ID), values: { provider: ID } },
  accountDeleteSocial: { build: () => accountDeleteSocialPath(ID), values: { provider: ID } },
  // FEAT-16 bulletin
  feedbackCreate: { build: () => feedbackPath(), values: {} },
  dashboardLayout: { build: () => dashboardLayoutPath(), values: {} },
  dashboardLayoutUpdate: { build: () => dashboardLayoutPath(), values: {} },
  uploadsList: { build: () => uploadsPath(), values: {} },
  uploadCreate: { build: () => uploadsPath(), values: {} },
  uploadDelete: { build: () => uploadPath(ID), values: { id: ID } },
  uploadsReferenced: { build: () => uploadsReferencedPath(), values: {} },
  // FEAT-20 global search
  search: { build: () => searchPath(), values: {} },
  // FEAT-21 trash
  trashList: { build: () => trashPath(), values: {} },
  trashRestore: { build: () => trashRestorePath(ID), values: { id: ID } },
  trashDelete: { build: () => trashItemPath(ID), values: { id: ID } },
  trashPurge: { build: () => trashPurgePath(), values: {} },
  // FEAT-29 comments
  taskComments: { build: () => taskCommentsPath(ID), values: { task_id: ID } },
  taskCommentAdd: { build: () => taskCommentsPath(ID), values: { task_id: ID } },
  taskCommentsRead: { build: () => taskCommentsReadPath(ID), values: { task_id: ID } },
  taskCommentEdit: { build: () => taskCommentPath(ID), values: { id: ID } },
  taskCommentDelete: { build: () => taskCommentPath(ID), values: { id: ID } },
  taskCommentRestore: { build: () => taskCommentRestorePath(ID), values: { id: ID } },
  commentFilter: { build: () => commentFilterPath(), values: {} },
  // FEAT-32 links
  taskLinksAdd: { build: () => taskLinksPath(), values: {} },
  taskLinksRemove: { build: () => taskLinksRemovePath(), values: {} },
  taskLinksRestore: { build: () => taskLinksRestorePath(), values: {} },
  taskLinkChoices: { build: () => taskLinkChoicesPath(), values: {} },
  // FEAT-31 files
  taskFiles: { build: () => taskFilesPath(ID), values: { task_id: ID } },
  taskFileAdd: { build: () => myFilesPath(), values: {} },
  taskFileSource: { build: () => taskFileSourcePath(ID), values: { id: ID } },
  taskFileDelete: { build: () => taskFilePath(ID), values: { id: ID } },
  filesMine: { build: () => myFilesPath(), values: {} },
  analyticsGrowth: { build: () => analyticsPath("growth"), values: {} },
  analyticsEngagement: { build: () => analyticsPath("engagement"), values: {} },
  analyticsHealth: { build: () => analyticsPath("health"), values: {} },
  analyticsFeedback: { build: () => analyticsPath("feedback"), values: {} },
  analyticsRollup: { build: () => analyticsRollupPath(), values: {} },
  analyticsFeedbackRead: { build: () => analyticsFeedbackReadPath(ID), values: { id: ID } },
};

describe("request path builders match the vendored contract routes", () => {
  it("every contract route has a builder (and no builder is orphaned)", () => {
    expect(Object.keys(builders).sort()).toEqual(Object.keys(contract.routes).sort());
  });

  for (const [key, { build, values }] of Object.entries(builders)) {
    it(`${key}: builder output equals the filled contract template`, () => {
      const template = (contract.routes as Record<string, string>)[key];
      expect(build()).toBe(fill(template, values));
    });
  }

  it("encodes each value exactly once", () => {
    expect(taskStatusPath(ID, "Complete")).toBe(`/tasks/update-task-status/${ID_ENCODED}/status/Complete`);
    expect(subTaskStatusPath(ID, "Complete")).toBe(
      `/tasks/update-subtask-status/${ID_ENCODED}/status/Complete`
    );
    expect(taskStatusPath(ID, "Complete")).not.toContain("%25");
    expect(subTaskStatusPath(ID, "Complete")).not.toContain("%25");
  });
});
