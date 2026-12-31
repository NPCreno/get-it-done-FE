import {
  getDashboardData,
  getMonth,
  getReviewMonth,
  getStarredTasks,
  getTaggedTasks,
  getTags,
  getTableViews,
  getTaskSorts,
  getStreakCount,
  getTaskCompletionTrend,
  getTaskDistributionData,
  getTaskDistributionMonths,
  getTasksByProject,
  getTasksByUser,
  getToday,
} from "@/app/api/taskRequests";
import {
  getBoardFilters,
  getProjectById,
  getProjectsForUser,
  getProjectSummary,
  getProjectsOverview,
} from "@/app/api/projectsRequests";
import { getEmailVerification, getRecoveryCodes, getUser } from "@/app/api/userRequests";
import { getApiTokens } from "@/app/api/tokensRequests";
import { getIdentities } from "@/app/api/socialRequests";
import { checkOAuthAuthorize, getOAuthGrants } from "@/app/api/oauthRequests";
import type { OAuthAuthorizeParams } from "@/app/contracts/requests";
import { getChatMembers, getChatMessagesPage, getChatUnread, getSharedProjects } from "@/app/api/chatRequests";
import { searchAll } from "@/app/api/searchRequests";
import { getTrash } from "@/app/api/trashRequests";
import { qk } from "./keys";
import { unwrap } from "./unwrap";
import type { TaskWindow } from "./window";

type Ctx = { signal: AbortSignal };

/**
 * One spec per resource: the key and the request are built from the SAME
 * parameters, which is what keeps "the key equals the request params" true.
 * Query functions forward TanStack's signal, so cancellation reaches the fetch.
 */
export const profileSpec = (id: string) => ({
  queryKey: qk.profile(id),
  queryFn: async ({ signal }: Ctx) => unwrap(await getUser(id, { signal })),
});

export const projectsSpec = (id: string) => ({
  queryKey: qk.projects(id),
  queryFn: async ({ signal }: Ctx) => unwrap(await getProjectsForUser(id, { signal })),
});

export const projectSpec = (id: string, projectId: string) => ({
  queryKey: qk.project(id, projectId),
  queryFn: async ({ signal }: Ctx) => unwrap(await getProjectById(projectId, { signal })),
});

/** R3: the projects list (board 08). */
export const projectsOverviewSpec = (id: string, tz: string) => ({
  queryKey: qk.projectsOverview(id, tz),
  queryFn: async ({ signal }: Ctx) => unwrap(await getProjectsOverview(tz, { signal })),
});

/** R3: the project page (board 09). */
export const projectSummarySpec = (id: string, projectId: string, tz: string) => ({
  queryKey: qk.projectSummary(id, projectId, tz),
  queryFn: async ({ signal }: Ctx) => unwrap(await getProjectSummary(projectId, tz, { signal })),
});

/** FEAT-15 my saved filters and sort for one board. */
export const boardFiltersSpec = (id: string, projectId: string) => ({
  queryKey: qk.boardFilters(id, projectId),
  queryFn: async ({ signal }: Ctx) => unwrap(await getBoardFilters(projectId, { signal })),
});

export const upcomingSpec = (id: string, w: TaskWindow) => ({
  queryKey: qk.upcoming(id, w),
  queryFn: async ({ signal }: Ctx) => unwrap(await getTasksByUser(id, w.start, w.end, { signal })),
});

/** FEAT-22 "Starred everywhere". The user is the token; `id` only scopes the cache. */
export const starredSpec = (id: string, tz: string) => ({
  queryKey: qk.starred(id, tz),
  queryFn: async ({ signal }: Ctx) => unwrap(await getStarredTasks(tz, { signal })),
});

/** FEAT-23 my sorts. The user is the token; `id` only scopes the cache. */
export const sortsSpec = (id: string) => ({
  queryKey: qk.taskSorts(id),
  queryFn: async ({ signal }: Ctx) => unwrap(await getTaskSorts({ signal })),
});

/** FEAT-27 how I left every table. The user is the token; `id` only scopes the cache. */
export const tableViewsSpec = (id: string) => ({
  queryKey: qk.tableViews(id),
  queryFn: async ({ signal }: Ctx) => unwrap(await getTableViews({ signal })),
});

/** FEAT-26 my tags and tag filters. The user is the token; `id` only scopes the cache. */
export const tagsSpec = (id: string) => ({
  queryKey: qk.tags(id),
  queryFn: async ({ signal }: Ctx) => unwrap(await getTags({ signal })),
});

export const taggedSpec = (id: string, tagId: string, tz: string) => ({
  queryKey: qk.tagged(id, tagId, tz),
  queryFn: async ({ signal }: Ctx) => unwrap(await getTaggedTasks(tagId, tz, { signal })),
});

export const projectTasksSpec = (id: string, projectId: string, w: TaskWindow) => ({
  queryKey: qk.projectTasks(id, projectId, w),
  queryFn: async ({ signal }: Ctx) => unwrap(await getTasksByProject(projectId, w.start, w.end, { signal })),
});

export const summarySpec = (id: string, w: TaskWindow) => ({
  queryKey: qk.summary(id, w),
  queryFn: async ({ signal }: Ctx) => unwrap(await getDashboardData(id, w.start, w.end, { signal })),
});

export const trendSpec = (id: string, r: { start: string; end: string }, tz: string) => ({
  queryKey: qk.trend(id, r, tz),
  queryFn: async ({ signal }: Ctx) => unwrap(await getTaskCompletionTrend(id, r.start, r.end, tz, { signal })),
});

export const distributionSpec = (id: string, month: string, year: string, tz: string) => ({
  queryKey: qk.distribution(id, month, year, tz),
  queryFn: async ({ signal }: Ctx) => unwrap(await getTaskDistributionData(id, month, year, tz, { signal })),
});

export const distributionMonthsSpec = (id: string, year: string, tz: string) => ({
  queryKey: qk.distributionMonths(id, year, tz),
  queryFn: async ({ signal }: Ctx) => unwrap(await getTaskDistributionMonths(id, year, tz, { signal })),
});

export const streakSpec = (id: string, tz: string) => ({
  queryKey: qk.streak(id, tz),
  queryFn: async ({ signal }: Ctx) => unwrap(await getStreakCount(id, tz, { signal })),
});

/** R6: today's wins (subtitle, wins strip, the done toast's N). `localDate` only keys the day; see `qk.today`. */
export const todaySpec = (id: string, tz: string, localDate: string) => ({
  queryKey: qk.today(id, tz, localDate),
  queryFn: async ({ signal }: Ctx) => unwrap(await getToday(id, tz, { signal })),
});

/** R6: "November so far" and the months before it. */
export const monthSpec = (id: string, month: string, tz: string) => ({
  queryKey: qk.month(id, month, tz),
  queryFn: async ({ signal }: Ctx) => unwrap(await getMonth(id, month, tz, { signal })),
});

/** RD-5 "My month" (board 19 "Month in review"). */
export const reviewMonthSpec = (id: string, month: string, tz: string) => ({
  queryKey: qk.reviewMonth(id, month, tz),
  queryFn: async ({ signal }: Ctx) => unwrap(await getReviewMonth(id, month, tz, { signal })),
});

// ------------------------------------------------------------------- chat (FEAT-05)

export const chatMembersSpec = (id: string, projectId: string) => ({
  queryKey: qk.chatMembers(id, projectId),
  queryFn: async ({ signal }: Ctx) => unwrap(await getChatMembers(projectId, { signal })),
});

/** The user is the token; `id` only scopes the cache. */
export const sharedProjectsSpec = (id: string) => ({
  queryKey: qk.sharedProjects(id),
  queryFn: async ({ signal }: Ctx) => unwrap(await getSharedProjects({ signal })),
});

/** FEAT-08. The user is the token; `id` only scopes the cache. */
export const chatUnreadSpec = (id: string) => ({
  queryKey: qk.chatUnread(id),
  queryFn: async ({ signal }: Ctx) => unwrap(await getChatUnread({ signal })),
});

/** Infinite, newest page first. The cursor is the page param, not part of the key. */
export const chatMessagesSpec = (id: string, projectId: string) => ({
  queryKey: qk.chatMessages(id, projectId),
  queryFn: async ({ signal, pageParam }: Ctx & { pageParam: string | undefined }) =>
    unwrap(await getChatMessagesPage(projectId, pageParam, { signal })),
  initialPageParam: undefined as string | undefined,
  getNextPageParam: (last: { next_cursor: string | null }) => last.next_cursor ?? undefined,
});

// ------------------------------------------------------------- API tokens (FEAT-07)

/** The user is the token; `id` only scopes the cache. */
export const apiTokensSpec = (id: string) => ({
  queryKey: qk.apiTokens(id),
  queryFn: async ({ signal }: Ctx) => unwrap(await getApiTokens({ signal })),
});

/** FEAT-12 the recovery code count. The user is the token; `id` only scopes the cache. */
export const recoveryCodesSpec = (id: string) => ({
  queryKey: qk.recoveryCodes(id),
  queryFn: async ({ signal }: Ctx) => unwrap(await getRecoveryCodes({ signal })),
});

/** FEAT-13 whether the account confirmed its email. */
export const emailVerificationSpec = (id: string) => ({
  queryKey: qk.emailVerification(id),
  queryFn: async ({ signal }: Ctx) => unwrap(await getEmailVerification({ signal })),
});

/** FEAT-21 my trash. */
export const trashSpec = (id: string) => ({
  queryKey: qk.trash(id),
  queryFn: async ({ signal }: Ctx) => unwrap(await getTrash({ signal })),
});

/** FEAT-04d connected sign-ins. */
export const identitiesSpec = (id: string) => ({
  queryKey: qk.identities(id),
  queryFn: async ({ signal }: Ctx) => unwrap(await getIdentities({ signal })),
});

/** FEAT-07d connected apps. */
export const oauthGrantsSpec = (id: string) => ({
  queryKey: qk.oauthGrants(id),
  queryFn: async ({ signal }: Ctx) => unwrap(await getOAuthGrants({ signal })),
});

/** FEAT-07d the consent page's check; the request sends exactly the params in the key. */
export const oauthCheckSpec = (id: string, params: OAuthAuthorizeParams) => ({
  queryKey: qk.oauthCheck(id, params),
  queryFn: async ({ signal }: Ctx) => unwrap(await checkOAuthAuthorize(params, { signal })),
});

/** FEAT-20 global search; the request sends exactly the key's query and limit. */
export const searchSpec = (id: string, q: string, limit: number) => ({
  queryKey: qk.search(id, q, limit),
  queryFn: async ({ signal }: Ctx) => unwrap(await searchAll(q, limit, { signal })),
});
