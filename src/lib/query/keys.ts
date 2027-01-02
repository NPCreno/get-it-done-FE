import type { NotificationFilter } from "@/app/contracts/enums";
import type { OAuthAuthorizeParams } from "@/app/contracts/requests";
import type { TaskWindow } from "./window";

/**
 * Rule: every parameter sent to the API appears in the key with the exact
 * value sent, and no key holds a value the request does not use. `specs.ts`
 * builds each request FROM the key parameters, and a test enforces it.
 */
const u = (id: string) => ["u", id] as const;

/** Allowlisted log label for a key: never contains a key value (user id, project id, dates, months). */
export function resourceOf(key: readonly unknown[]): string {
  if (key[0] !== "u") return "unknown";
  const [, , area, a, b] = key;
  if (area === "profile") return "profile";
  if (area === "notifications") return "notifications";
  if (area === "preferences") return "preferences";
  if (area === "api-tokens") return "apiTokens";
  if (area === "recovery-codes") return "recoveryCodes";
  if (area === "email-verification") return "emailVerification";
  if (area === "identities") return "identities";
  if (area === "oauth-grants") return "oauthGrants";
  if (area === "oauth-check") return "oauth.check";
  if (area === "board-filters") return "boardFilters";
  if (area === "task-sorts") return "taskSorts";
  if (area === "table-views") return "tableViews";
  if (area === "bulletin-layout") return "bulletin.layout";
  if (area === "uploads") return "bulletin.uploads";
  if (area === "projects") {
    if (a === "shared") return "chat.shared";
    if (a === "chat-unread") return "chat.unread";
    if (a === "overview") return "projects.overview";
    if (b === "summary") return "projects.summary";
    if (b === "members") return "chat.members";
    if (b === "messages") return "chat.messages";
    return key.length > 3 ? "projects.detail" : "projects";
  }
  if (area === "tasks") {
    if (a === "search") return "tasks.search";
    if (a === "trash") return "tasks.trash";
    if (a === "starred") return "tasks.starred";
    if (a === "tags") return "tasks.tags";
    if (a === "tagged") return "tasks.tagged";
    if (a === "comments") return "tasks.comments";
    if (a === "files") return "tasks.files";
    if (a === "my-files") return "tasks.myFiles";
    if (a === "link-choices") return "tasks.linkChoices";
    return a === "upcoming" ? "tasks.upcoming" : a === "project" ? "tasks.project" : "unknown";
  }
  if (area === "analytics" && ["summary", "trend", "distribution", "streak", "today", "month", "review-month"].includes(a as string)) {
    return `analytics.${a as string}`;
  }
  return "unknown";
}

export const qk = {
  profile: (id: string) => [...u(id), "profile"] as const,
  projects: (id: string) => [...u(id), "projects"] as const,
  project: (id: string, projectId: string) => [...u(id), "projects", projectId] as const,
  /**
   * R3 (RB-1). Under the `projects` prefix, so a task change ("task" invalidates `projects`), a project save
   * and a recorded focus session all refresh them.
   */
  projectsOverview: (id: string, tz: string) => [...u(id), "projects", "overview", tz] as const,
  projectSummary: (id: string, projectId: string, tz: string) => [...u(id), "projects", projectId, "summary", tz] as const,
  tasks: (id: string) => [...u(id), "tasks"] as const, // prefix
  /** FEAT-09 prefixes for a targeted refresh: my task board (every window), one project's tasks. */
  upcomingAll: (id: string) => [...u(id), "tasks", "upcoming"] as const,
  projectTasksOf: (id: string, projectId: string) => [...u(id), "tasks", "project", projectId] as const,
  /** FEAT-22 every unfinished task I starred. Under `tasks`, so every task change and star refreshes it. */
  starredAll: (id: string) => [...u(id), "tasks", "starred"] as const,
  starred: (id: string, tz: string) => [...u(id), "tasks", "starred", tz] as const,
  /**
   * FEAT-26 my tags, their open task counts and the lists' tag filters; and one tag's tasks. Under `tasks`, so every
   * task change refreshes the counts.
   */
  tags: (id: string) => [...u(id), "tasks", "tags"] as const,
  tagged: (id: string, tagId: string, tz: string) => [...u(id), "tasks", "tagged", tagId, tz] as const,
  /** FEAT-29 a task's comments and history. Under `tasks`, so a change to the task adds its line. */
  commentsAll: (id: string) => [...u(id), "tasks", "comments"] as const,
  comments: (id: string, taskId: string) => [...u(id), "tasks", "comments", taskId] as const,
  /** FEAT-31 a task's files, and everything I added. Under `tasks`: a task that goes takes its files along. */
  filesAll: (id: string) => [...u(id), "tasks", "files"] as const,
  files: (id: string, taskId: string) => [...u(id), "tasks", "files", taskId] as const,
  myFiles: (id: string) => [...u(id), "tasks", "my-files"] as const,
  /** FEAT-32 what the link picker offers. Under `tasks`: a new link changes what would make a circle. */
  linkChoices: (id: string, tasks: readonly string[], q: string) => [...u(id), "tasks", "link-choices", tasks.join(","), q] as const,
  /** FEAT-23 my sort of every list. Not under `tasks`: a task change doesn't touch it. */
  taskSorts: (id: string) => [...u(id), "task-sorts"] as const,
  /** FEAT-27 how I left every table. Not under `tasks` either. */
  tableViews: (id: string) => [...u(id), "table-views"] as const,
  upcoming: (id: string, w: TaskWindow) => [...u(id), "tasks", "upcoming", w.start, w.end] as const,
  projectTasks: (id: string, projectId: string, w: TaskWindow) =>
    [...u(id), "tasks", "project", projectId, w.start, w.end] as const,
  /** The prefix of every notification list (invalidations and the stream use it). */
  notifications: (id: string) => [...u(id), "notifications"] as const,
  /** R4: one infinite list per filter; the cursor is a page param, not part of the key. */
  notificationsList: (id: string, filter: NotificationFilter) => [...u(id), "notifications", filter] as const,
  /** R4 (RB-2): the notification switches, the zone and the password date. */
  preferences: (id: string) => [...u(id), "preferences"] as const,
  /**
   * FEAT-05 chat. These sit under the `projects` prefix (plan 31b), so a project
   * save or delete also invalidates them; only active queries refetch.
   */
  chatMembers: (id: string, projectId: string) => [...u(id), "projects", projectId, "members"] as const,
  sharedProjects: (id: string) => [...u(id), "projects", "shared"] as const,
  /** FEAT-08 unread counts for every chat this user is in. Under `projects`, like the chat keys. */
  chatUnread: (id: string) => [...u(id), "projects", "chat-unread"] as const,
  /** One infinite list per project; the cursor is a page param, not part of the key. */
  chatMessages: (id: string, projectId: string) => [...u(id), "projects", projectId, "messages"] as const,
  /**
   * FEAT-15 my saved filters and sort for one board. Not under `projects`: only my own save changes them,
   * so a task change does not refetch them.
   */
  boardFilters: (id: string, projectId: string) => [...u(id), "board-filters", projectId] as const,
  /** FEAT-16 my bulletin layout; only my own saves (or an image delete) change it. */
  bulletinLayout: (id: string) => [...u(id), "bulletin-layout"] as const,
  /** FEAT-16 my uploaded stickers and backgrounds. */
  uploads: (id: string) => [...u(id), "uploads"] as const,
  /** FEAT-12 how many recovery codes are left. Never a code: the created set is never cached. */
  recoveryCodes: (id: string) => [...u(id), "recovery-codes"] as const,
  /** FEAT-13 whether the account confirmed its email. */
  emailVerification: (id: string) => [...u(id), "email-verification"] as const,
  /** FEAT-04d the account's connected sign-ins (Google, Discord). Never a token. */
  identities: (id: string) => [...u(id), "identities"] as const,
  /** FEAT-07 the user's personal access tokens. List items only: a secret is never cached. */
  apiTokens: (id: string) => [...u(id), "api-tokens"] as const,
  /** FEAT-07d the user's connected apps (OAuth grants). Never a token. */
  oauthGrants: (id: string) => [...u(id), "oauth-grants"] as const,
  /** FEAT-07d one consent request's check: the key holds exactly the forwarded parameters. */
  oauthCheck: (id: string, params: OAuthAuthorizeParams) => [...u(id), "oauth-check", params] as const,
  /**
   * FEAT-20 global search. Under `tasks`, so a task or project change (both invalidate `tasks`) refreshes an
   * open search. `q` is the trimmed query exactly as sent.
   */
  search: (id: string, q: string, limit: number) => [...u(id), "tasks", "search", q, limit] as const,
  /** FEAT-21 my trash. Under `tasks`, so every task or project delete (both invalidate `tasks`) refreshes it. */
  trash: (id: string) => [...u(id), "tasks", "trash"] as const,
  analytics: (id: string) => [...u(id), "analytics"] as const, // prefix
  summary: (id: string, w: TaskWindow) => [...u(id), "analytics", "summary", w.start, w.end] as const,
  // R6: every analytics key ends in the zone the request sends (`tz`), so a zone change is a new key.
  trend: (id: string, r: { start: string; end: string }, tz: string) =>
    [...u(id), "analytics", "trend", r.start, r.end, tz] as const,
  distribution: (id: string, month: string, year: string, tz: string) =>
    [...u(id), "analytics", "distribution", year, month, tz] as const,
  /** UX-07: under "distribution", so whatever refreshes the distribution refreshes its months too. */
  distributionMonths: (id: string, year: string, tz: string) =>
    [...u(id), "analytics", "distribution", year, "months", tz] as const,
  streak: (id: string, tz: string) => [...u(id), "analytics", "streak", tz] as const,
  /**
   * R6 today's wins. `localDate` (YYYY-MM-DD in `tz`) is the one key value the request does not send: it makes the
   * next day a new key, so a page left open past midnight starts the new day on its next refetch.
   */
  today: (id: string, tz: string, localDate: string) => [...u(id), "analytics", "today", tz, localDate] as const,
  /** R6 "November so far": `month` is "YYYY-MM". */
  month: (id: string, month: string, tz: string) => [...u(id), "analytics", "month", month, tz] as const,
  /** RD-5 "My month": under the analytics prefix, so every task change refreshes it with the rest. */
  reviewMonth: (id: string, month: string, tz: string) => [...u(id), "analytics", "review-month", month, tz] as const,
};
