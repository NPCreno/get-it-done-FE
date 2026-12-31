import { beforeEach, describe, expect, it, vi } from "vitest";

const ok = (data: unknown) => Promise.resolve({ ok: true, status: 200, data });
vi.mock("@/app/api/taskRequests", () => ({
  getTasksByUser: vi.fn(() => ok([])),
  getTasksByProject: vi.fn(() => ok([])),
  getDashboardData: vi.fn(() => ok({})),
  getTaskCompletionTrend: vi.fn(() => ok([])),
  getTaskDistributionData: vi.fn(() => ok([])),
  getStarredTasks: vi.fn(() => ok([])),
  getTaskSorts: vi.fn(() => ok([])),
  getTableViews: vi.fn(() => ok([])),
  getTags: vi.fn(() => ok({ tags: [], filters: [] })),
  getTaggedTasks: vi.fn(() => ok([])),
  getStreakCount: vi.fn(() => ok({ count: 0 })),
  getToday: vi.fn(() => ok({})),
  getMonth: vi.fn(() => ok({})),
  getReviewMonth: vi.fn(() => ok({})),
}));
vi.mock("@/app/api/projectsRequests", () => ({
  getProjectsForUser: vi.fn(() => ok([])),
  getProjectById: vi.fn(() => ok({})),
}));
vi.mock("@/app/api/userRequests", () => ({ getUser: vi.fn(() => ok({})) }));
vi.mock("@/app/api/searchRequests", () => ({ searchAll: vi.fn(() => ok({ query: "", tasks: [], projects: [] })) }));

import * as tasks from "@/app/api/taskRequests";
import * as projects from "@/app/api/projectsRequests";
import * as users from "@/app/api/userRequests";
import * as search from "@/app/api/searchRequests";
import { qk } from "../keys";
import {
  distributionSpec,
  monthSpec,
  reviewMonthSpec,
  searchSpec,
  profileSpec,
  projectSpec,
  projectsSpec,
  projectTasksSpec,
  sortsSpec,
  starredSpec,
  taggedSpec,
  tableViewsSpec,
  tagsSpec,
  streakSpec,
  summarySpec,
  todaySpec,
  trendSpec,
  upcomingSpec,
} from "../specs";
import { windowFor } from "../window";

const w = windowFor(Date.parse("2026-11-10T10:03:00.000Z"));
const range = { start: "2026-11-09", end: "2026-11-15" };
const TZ = "Asia/Manila";
const signal = new AbortController().signal;

beforeEach(() => vi.clearAllMocks());

describe("key <=> request: the request is built from the key parameters", () => {
  /** [spec, helper, expected helper args, key tail after ['u', id]] */
  const cases = [
    ["profile", () => profileSpec("u1"), users.getUser, ["u1"], ["profile"]],
    ["projects", () => projectsSpec("u1"), projects.getProjectsForUser, ["u1"], ["projects"]],
    ["project", () => projectSpec("u1", "P1"), projects.getProjectById, ["P1"], ["projects", "P1"]],
    ["upcoming", () => upcomingSpec("u1", w), tasks.getTasksByUser, ["u1", w.start, w.end], ["tasks", "upcoming", w.start, w.end]],
    [
      "projectTasks",
      () => projectTasksSpec("u1", "P1", w),
      tasks.getTasksByProject,
      ["P1", w.start, w.end],
      ["tasks", "project", "P1", w.start, w.end],
    ],
    ["summary", () => summarySpec("u1", w), tasks.getDashboardData, ["u1", w.start, w.end], ["analytics", "summary", w.start, w.end]],
    // R6: every analytics request sends the zone, and its key ends in it.
    ["trend", () => trendSpec("u1", range, TZ), tasks.getTaskCompletionTrend, ["u1", range.start, range.end, TZ], ["analytics", "trend", range.start, range.end, TZ]],
    ["distribution", () => distributionSpec("u1", "11", "2026", TZ), tasks.getTaskDistributionData, ["u1", "11", "2026", TZ], ["analytics", "distribution", "2026", "11", TZ]],
    ["tags", () => tagsSpec("u1"), tasks.getTags, [], ["tasks", "tags"]],
    ["tagged", () => taggedSpec("u1", "g1", TZ), tasks.getTaggedTasks, ["g1", TZ], ["tasks", "tagged", "g1", TZ]],
    ["starred", () => starredSpec("u1", TZ), tasks.getStarredTasks, [TZ], ["tasks", "starred", TZ]],
    ["tableViews", () => tableViewsSpec("u1"), tasks.getTableViews, [], ["table-views"]],
    ["sorts", () => sortsSpec("u1"), tasks.getTaskSorts, [], ["task-sorts"]],
    ["streak", () => streakSpec("u1", TZ), tasks.getStreakCount, ["u1", TZ], ["analytics", "streak", TZ]],
    ["month", () => monthSpec("u1", "2026-11", TZ), tasks.getMonth, ["u1", "2026-11", TZ], ["analytics", "month", "2026-11", TZ]],
    // RD-5: "My month" sends the zone too, and sits under the analytics prefix (task events refresh it).
    ["review month", () => reviewMonthSpec("u1", "2026-11", TZ), tasks.getReviewMonth, ["u1", "2026-11", TZ], ["analytics", "review-month", "2026-11", TZ]],
    // FEAT-20: search sits under the tasks prefix, so task and project changes refresh an open search.
    ["search", () => searchSpec("u1", "buy milk", 6), search.searchAll, ["buy milk", 6], ["tasks", "search", "buy milk", 6]],
  ] as const;

  for (const [name, make, helper, args, tail] of cases) {
    it(name, async () => {
      const spec = make();
      expect(spec.queryKey.slice(0, 2)).toEqual(["u", "u1"]);
      expect(spec.queryKey.slice(2)).toEqual([...tail]);
      await spec.queryFn({ signal });
      expect(helper).toHaveBeenCalledTimes(1);
      const call = (helper as unknown as ReturnType<typeof vi.fn>).mock.calls[0];
      expect(call.slice(0, args.length)).toEqual([...args]);
      // TanStack's signal is forwarded so cancellation reaches the fetch.
      expect(call[args.length]).toEqual({ signal });
    });
  }

  it("today: the request sends the zone; the key also holds the local date, so midnight starts a new key", async () => {
    const spec = todaySpec("u1", TZ, "2026-11-10");
    expect(spec.queryKey).toEqual(["u", "u1", "analytics", "today", TZ, "2026-11-10"]);
    await spec.queryFn({ signal });
    expect(vi.mocked(tasks.getToday).mock.calls[0]).toEqual(["u1", TZ, { signal }]);
    expect(todaySpec("u1", TZ, "2026-11-11").queryKey).not.toEqual(spec.queryKey);
    expect(todaySpec("u1", "UTC", "2026-11-10").queryKey).not.toEqual(spec.queryKey);
  });
});

describe("hierarchy and isolation", () => {
  it("task and analytics prefixes contain their children", () => {
    const starts = (child: readonly unknown[], prefix: readonly unknown[]) => prefix.every((p, i) => child[i] === p);
    expect(starts(qk.upcoming("u1", w), qk.tasks("u1"))).toBe(true);
    expect(starts(qk.projectTasks("u1", "P1", w), qk.tasks("u1"))).toBe(true);
    expect(starts(qk.summary("u1", w), qk.analytics("u1"))).toBe(true);
    expect(starts(qk.today("u1", TZ, "2026-11-10"), qk.analytics("u1"))).toBe(true);
    expect(starts(qk.reviewMonth("u1", "2026-11", TZ), qk.analytics("u1"))).toBe(true);
    expect(starts(qk.month("u1", "2026-11", TZ), qk.analytics("u1"))).toBe(true);
    expect(starts(qk.project("u1", "P1"), qk.projects("u1"))).toBe(true);
  });

  it("another user's keys never match this user's prefixes", () => {
    const starts = (child: readonly unknown[], prefix: readonly unknown[]) => prefix.every((p, i) => child[i] === p);
    expect(starts(qk.upcoming("u2", w), qk.tasks("u1"))).toBe(false);
    expect(starts(qk.profile("u2"), qk.profile("u1"))).toBe(false);
  });
});

describe("R6: a task change refreshes today and the month", () => {
  it("both sit under the analytics prefix that task, status and SSE events invalidate", async () => {
    const { invalidationsFor, tasksInvalidationsFor } = await import("../invalidation");
    const starts = (child: readonly unknown[], prefix: readonly unknown[]) => prefix.every((p, i) => child[i] === p);
    for (const keys of [invalidationsFor("task", "u1"), invalidationsFor("subtask-status", "u1"), tasksInvalidationsFor("u1", "P1")]) {
      expect(keys.some((k) => starts(qk.today("u1", TZ, "2026-11-10"), k))).toBe(true);
      expect(keys.some((k) => starts(qk.month("u1", "2026-11", TZ), k))).toBe(true);
    }
  });
});
