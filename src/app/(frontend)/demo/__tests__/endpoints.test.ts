import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/app/utils/utils", async (orig) => ({
  ...(await orig<typeof import("@/app/utils/utils")>()),
  getAccessToken: vi.fn(() => null),
}));
vi.mock("@/lib/clientSession", () => ({ refreshSession: vi.fn(), expireSession: vi.fn() }));

import * as chatRequests from "@/app/api/chatRequests";
import * as projectsRequests from "@/app/api/projectsRequests";
import * as taskRequests from "@/app/api/taskRequests";
import * as tokensRequests from "@/app/api/tokensRequests";
import * as oauthRequests from "@/app/api/oauthRequests";
import * as focusRequests from "@/app/api/focusRequests";
import * as notificationsRequests from "@/app/api/notificationsRequests";
import * as userRequests from "@/app/api/userRequests";
import { getAccessToken } from "@/app/utils/utils";
import { expireSession, refreshSession } from "@/lib/clientSession";
import * as specs from "@/lib/query/specs";
import { testClient } from "@/lib/query/__tests__/helpers";
import { windowFor } from "@/lib/query/window";
import { fixedClock } from "../fake/clock";
import { ROUTE_KEYS } from "../fake/router";
import { DEMO_USER_ID } from "../fake/seed";
import { createDemoRuntime } from "../runtime";

/**
 * D8, the drift guard. Every export of specs.ts, taskRequests.ts, projectsRequests.ts, chatRequests.ts, tokensRequests.ts and oauthRequests.ts is IN
 * SCOPE by default and must be given seed-valid args below, or an entry in ALLOW with a reason.
 * A new spec or helper therefore fails this test until it gets a fake route or a reasoned entry.
 */
const ALLOW: Record<string, string> = {
  // specs.ts
  profileSpec: "GET /user/get/:id is used only by MainLayout's useProfile; the demo has no MainLayout (501 by design)",
  projectSpec: "project detail is on the projects page, not the dashboard",
  projectTasksSpec: "project tasks are on the projects page, not the dashboard",
  // taskRequests.ts
  getTasksByProject: "projects page only (GET /tasks/getTasksByProj/:id)",
  // projectsRequests.ts
  createProject: "project CRUD is on the projects page, not the dashboard",
  getProjectById: "project detail is on the projects page, not the dashboard",
  updateProject: "project CRUD is on the projects page, not the dashboard",
  deleteProjectById: "project CRUD is on the projects page, not the dashboard",
  setProjectStatus: "project status is on the project page, not the dashboard",
  // FEAT-05 chat (specs.ts and chatRequests.ts)
  chatMembersSpec: "chat is not in the demo",
  sharedProjectsSpec: "chat is not in the demo",
  chatMessagesSpec: "chat is not in the demo",
  getChatMembers: "chat is not in the demo",
  addChatMember: "chat is not in the demo",
  removeChatMember: "chat is not in the demo",
  getSharedProjects: "chat is not in the demo",
  getChatMessagesPage: "chat is not in the demo",
  sendChatMessage: "chat is not in the demo",
  deleteChatMessage: "chat is not in the demo",
  // FEAT-08 unread badges
  chatUnreadSpec: "chat is not in the demo",
  getChatUnread: "chat is not in the demo",
  markChatRead: "chat is not in the demo",
  // FEAT-07 personal access tokens (specs.ts and tokensRequests.ts)
  apiTokensSpec: "account settings are not in the demo",
  getApiTokens: "account settings are not in the demo",
  createApiToken: "account settings are not in the demo",
  revokeApiToken: "account settings are not in the demo",
  // FEAT-09 shared tasks (taskRequests.ts)
  setTaskAssignee: "assignment needs a shared project; not in the demo",
  // FEAT-30 rich descriptions
  sendDescriptionEditing: "who is editing is for shared projects; not in the demo",
  saveProjectDescription: "project CRUD is on the projects page, not the dashboard",
  // FEAT-26 managing tags
  updateTag: "managing tags is in Settings, which the demo has no route to",
  mergeTag: "managing tags is in Settings, which the demo has no route to",
  deleteTag: "managing tags is in Settings, which the demo has no route to",
  getTaggedTasks: "a tag's tasks open from Settings, which the demo has no route to",
  taggedSpec: "a tag's tasks open from Settings, which the demo has no route to",
  // FEAT-15 boards
  boardFiltersSpec: "boards are on the projects page, not the dashboard",
  getBoardFilters: "boards are on the projects page, not the dashboard",
  putBoardFilters: "boards are on the projects page, not the dashboard",
  // FEAT-27 the table
  tableViewsSpec: "the table is on the projects page, not the dashboard",
  getTableViews: "the table is on the projects page, not the dashboard",
  saveTableView: "the table is on the projects page, not the dashboard",
  moveTask: "boards are on the projects page, not the dashboard",
  // RD-5 "My month" (/month) and the month card: /demo is Today only (plan 57b §1)
  reviewMonthSpec: "the month in review (/month) is not in the demo, which is Today only",
  // FEAT-20 global search: the palette lives in MainLayout's top bar; the demo has no MainLayout
  searchSpec: "global search is in the signed-in top bar only; the demo has no MainLayout",
  trashSpec: "FEAT-21: the Trash page is signed-in only; the query is disabled while a transport is installed",
  getReviewMonth: "the month in review (/month) is not in the demo, which is Today only",
  // FEAT-07d OAuth consent and connected apps (specs.ts and oauthRequests.ts)
  oauthGrantsSpec: "account settings are not in the demo",
  oauthCheckSpec: "account settings are not in the demo (the consent page needs a real sign-in)",
  getOAuthGrants: "account settings are not in the demo",
  revokeOAuthGrant: "account settings are not in the demo",
  checkOAuthAuthorize: "account settings are not in the demo (the consent page needs a real sign-in)",
  sendOAuthDecision: "account settings are not in the demo (the consent page needs a real sign-in)",
  // userRequests.ts (R4: the preferences answer offline; the account itself is not in the demo)
  createUser: "signup goes to the same-origin BFF route, never the transport",
  getUser: "GET /user/get/:id is used only by MainLayout's useProfile; the demo has no MainLayout (501 by design)",
  updateUser: "the profile form is on Settings, which the demo has no route to",
  changePassword: "answers 400 'Not in the demo.' (checked separately below, so its route is still hit)",
  deleteAccount: "answers 400 'Not in the demo.' (checked separately below, so its route is still hit)",
  // FEAT-12 recovery codes: Settings and the dashboard nudge never ask while a transport is installed
  // (`recoveryCodesDemo()`), and the reset page is signed out, through the same-origin BFF route
  recoveryCodesSpec: "account settings are not in the demo; the query is disabled while a transport is installed",
  getRecoveryCodes: "account settings are not in the demo; the query is disabled while a transport is installed",
  createRecoveryCodes: "account settings are not in the demo (the Settings button is disabled there)",
  recoverPassword: "the signed-out reset goes to the same-origin BFF route, never the transport",
  requestPasswordResetEmail: "FEAT-02: the signed-out reset email goes to the same-origin BFF route, never the transport",
  confirmPasswordReset: "FEAT-02: the email link's reset goes to the same-origin BFF route, never the transport",
  emailVerificationSpec: "FEAT-13: the confirm-email banner is not in the demo; the query is disabled while a transport is installed",
  identitiesSpec: "FEAT-04d: Connected accounts is not in the demo; the query is disabled while a transport is installed",
  getEmailVerification: "FEAT-13: the confirm-email banner is not in the demo; the query is disabled while a transport is installed",
  resendEmailVerification: "FEAT-13: the banner's Resend button never renders in the demo (its status query is disabled)",
  confirmEmailVerification: "FEAT-13: the email link's confirm goes to the same-origin BFF route, never the transport",
};

const NOW = Date.parse("2026-11-16T12:00:00Z");
const W = windowFor(NOW);
const U = DEMO_USER_ID;

type Ids = { task: string; other: string; sub: string; sub2: string };
const ARGS: Record<string, (ids: Ids) => unknown[]> = {
  // specs.ts (run through a real QueryClient)
  projectsSpec: () => [U],
  upcomingSpec: () => [U, W],
  summarySpec: () => [U, W],
  trendSpec: () => [U, { start: "2026-11-09", end: "2026-11-15" }, "UTC"],
  distributionSpec: () => [U, "11", "2026", "UTC"],
  distributionMonthsSpec: () => [U, "2026", "UTC"],
  streakSpec: () => [U, "Asia/Manila"],
  starredSpec: () => [U, "Asia/Manila"],
  sortsSpec: () => [U],
  tagsSpec: () => [U],
  todaySpec: () => [U, "Asia/Manila", "2026-11-16"],
  monthSpec: () => [U, "2026-11", "Asia/Manila"],
  // taskRequests.ts
  createTaskApi: () => [{ title: "Drift guard task", priority: "Low", status: "Pending", isRecurring: false }],
  getTaskRepeat: (i) => [i.task],
  setTaskRepeat: (i) => [i.task, { rrule: "FREQ=DAILY", start: "2026-11-16" }],
  updateTaskApi: (i) => [i.task, { title: "Renamed by D8" }],
  saveTaskDescription: (i) => [i.task, { description: "- [ ] From D8", base: null }],
  deleteTaskApi: (i) => [i.other],
  deleteSubTaskApi: (i) => [i.sub2],
  renameSubTaskApi: (i) => [i.sub2, "Renamed by D8"],
  deleteRecurringTasksApi: () => ["TMP-demo-1"],
  getTasksByUser: () => [U, W.start, W.end],
  getDashboardData: () => [U, W.start, W.end],
  getTaskCompletionTrend: () => [U, "2026-11-09", "2026-11-15", "UTC"],
  getTaskDistributionData: () => [U, "11", "2026", "UTC"],
  getTaskDistributionMonths: () => [U, "2026", "UTC"],
  getStreakCount: () => [U, "Asia/Manila"],
  getStarredTasks: () => ["Asia/Manila"],
  getTaskSorts: () => [],
  saveTaskSort: (i) => [{ list: "today", field: "manual", dir: "asc", order: [i.task] }],
  setTaskStar: (i) => [i.task, true],
  getTags: () => [],
  setTaskTags: (i) => [i.task, ["errand"]],
  saveTagFilter: () => [{ list: "today", tags: [], match: "all" }],
  getToday: () => [U, "Asia/Manila"],
  getMonth: () => [U, "2026-11", "Asia/Manila"],
  updateTaskStatus: (i) => [i.task, "Complete"],
  updateSubTaskStatus: (i) => [i.sub, "Complete"],
  createSubTaskApi: (i) => [{ task_id: i.task, title: "Drift sub", status: "Pending" }],
  // projectsRequests.ts
  getProjectsForUser: () => [U],
  // R3 (RB-1): the task creator reads the overview; the summary and the focus POST answer offline.
  projectsOverviewSpec: () => [U, "UTC"],
  projectSummarySpec: () => [U, "demo-project-1", "UTC"],
  getProjectsOverview: () => ["UTC"],
  getProjectSummary: () => ["demo-project-1", "UTC"],
  // R4 (plan 55-R4b §4): notifications with the filter, read state, and the preferences answer offline.
  getNotificationsPage: () => ["unread", undefined],
  markNotificationRead: () => ["demo-notif-1"],
  markAllNotificationsRead: () => [],
  clearNotifications: () => [U],
  getPreferences: () => [],
  updatePreferences: () => [{ notifyDailySummary: false, timeZone: "Asia/Singapore" }],
  postFocusSession: (i) => [
    { clientId: "11111111-1111-4111-8111-111111111111", minutes: 25, startedAt: "2026-11-16T11:00:00.000Z", endedAt: "2026-11-16T11:25:00.000Z", taskId: i.task },
  ],
};

const fetchMock = vi.fn(() => {
  throw new Error("fetch must never be called in demo mode");
});

beforeEach(() => {
  vi.stubGlobal("fetch", fetchMock);
  vi.spyOn(console, "warn").mockImplementation(() => undefined);
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

const exportsOf = (m: Record<string, unknown>) => Object.entries(m).filter(([, v]) => typeof v === "function") as [string, (...a: unknown[]) => unknown][];
const ALL = [
  ...exportsOf(specs),
  ...exportsOf(taskRequests),
  ...exportsOf(projectsRequests),
  ...exportsOf(chatRequests),
  ...exportsOf(tokensRequests),
  ...exportsOf(oauthRequests),
  ...exportsOf(focusRequests),
  ...exportsOf(notificationsRequests),
  ...exportsOf(userRequests),
];

describe("D8: endpoint coverage", () => {
  it("every export is in scope with args, or allowlisted with a reason; neither list is stale", () => {
    const names = new Set(ALL.map(([n]) => n));
    const missing = ALL.map(([n]) => n).filter((n) => !(n in ARGS) && !(n in ALLOW));
    expect(missing, `no D8 args and no allowlist reason for: ${missing.join(", ")}`).toEqual([]);
    expect(Object.keys(ARGS).filter((n) => !names.has(n)), "stale ARGS").toEqual([]);
    expect(Object.keys(ALLOW).filter((n) => !names.has(n)), "stale ALLOW").toEqual([]);
    expect(Object.keys(ALLOW).filter((n) => n in ARGS), "both in scope and allowlisted").toEqual([]);
    for (const reason of Object.values(ALLOW)) expect(reason.length).toBeGreaterThan(10);
  });

  it("each in-scope entry is served by a fake route: a hit, no 501, no fetch; no fake route is dead", async () => {
    const rt = createDemoRuntime({ clock: fixedClock(NOW), recordHits: true });
    rt.start();
    try {
      const qc = testClient();
      const task = rt.store.tasks.find((t) => t.title === "Review the launch checklist")!;
      const other = rt.store.tasks.find((t) => t.title === "Book a dentist appointment")!;
      const ids: Ids = { task: task.task_id, other: other.task_id, sub: task.subtasks[0].taskSubInstance_id, sub2: task.subtasks[1].taskSubInstance_id };

      // Reads first, destructive helpers last (they remove rows the others use).
      const destructive = new Set(["deleteTaskApi", "deleteSubTaskApi", "deleteRecurringTasksApi", "clearNotifications"]);
      const inScope = ALL.filter(([n]) => n in ARGS).sort(([a], [b]) => Number(destructive.has(a)) - Number(destructive.has(b)));
      expect(inScope.length).toBeGreaterThan(0);
      for (const [name, fn] of inScope) {
        const before = rt.transport.hits.length;
        const args = ARGS[name](ids);
        if (name.endsWith("Spec")) {
          await qc.fetchQuery({ ...(fn(...args) as object), retry: false } as never);
        } else {
          const result = (await fn(...args)) as { ok: boolean; status: number };
          expect(result.ok, `${name}: ${JSON.stringify(result)}`).toBe(true);
        }
        const mine = rt.transport.hits.slice(before);
        expect(mine.length, `${name} made no request`).toBeGreaterThan(0);
        expect(mine.filter((h) => h.startsWith("UNMATCHED")), `${name} hit an unmatched route`).toEqual([]);
      }
      // R4: the password and delete routes answer a friendly refusal, offline.
      for (const call of [
        () => userRequests.changePassword({ currentPassword: "x", newPassword: "secret12" }),
        () => userRequests.deleteAccount({ password: "x" }),
      ]) {
        const r = await call();
        expect(r.ok).toBe(false);
        if (!r.ok) expect(r.status).toBe(400);
        if (!r.ok) expect(r.message).toBe("Not in the demo.");
      }
      const unhit = ROUTE_KEYS.filter((k) => !rt.transport.hits.includes(k));
      expect(unhit, `fake routes no dashboard entry reaches: ${unhit.join(", ")}`).toEqual([]);
      expect(fetchMock).not.toHaveBeenCalled();
      for (const s of [getAccessToken, refreshSession, expireSession]) expect(vi.mocked(s)).not.toHaveBeenCalled();
    } finally {
      rt.stop();
    }
  });
});
