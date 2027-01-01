import type { ZodType } from "zod";
import { describe, expect, it } from "vitest";
import {
  DashboardDataSchema,
  DistributionSchema,
  ProjectListItemSchema,
  StreakSchema,
  MonthSchema,
  TodaySchema,
  SubTaskSchema,
  TaskListItemSchema,
  TrendPointSchema,
} from "@/app/contracts/responses";
import { windowFor } from "@/lib/query/window";
import * as analytics from "../fake/analytics";
import { DAY_MS, fixedClock, HOUR_MS, utcDay } from "../fake/clock";
import { tasksInWindow } from "../fake/crud";
import { createDemoTransport, matchRoute, ROUTES } from "../fake/router";
import { buildSeed, DEMO_USER_ID } from "../fake/seed";
import { createDemoStore } from "../fake/store";

const NOON = Date.parse("2026-11-16T12:00:00Z");

function harness(now = NOON) {
  const clock = fixedClock(now);
  const store = createDemoStore(buildSeed(clock));
  const transport = createDemoTransport(() => store, clock, { recordHits: true });
  const call = async (method: string, path: string, query?: Record<string, string | number>, body?: unknown) => {
    const res = await transport({ method, path, query, body, signal: new AbortController().signal, timeoutMs: 1000 });
    return { status: res.status, json: JSON.parse(res.text) as { status?: string; message?: unknown; data?: unknown } };
  };
  const w = windowFor(now);
  const U = `/${DEMO_USER_ID}`;
  const list = async () => (await call("GET", `/tasks/getTasksByUser${U}`, { startDate: w.start, endDate: w.end })).json.data as { task_id: string; title: string; status: string; subInstances: { taskSubInstance_id: string; status: string }[] }[];
  return { clock, store, transport, call, w, U, list };
}

const CLOCKS = [
  "2026-11-16T00:00:30Z",
  "2026-11-16T12:00:00Z",
  "2026-11-16T23:59:30Z",
  "2026-12-01T00:00:30Z", // a month's 1st
  "2026-11-30T23:59:30Z", // a month's last day
  "2028-02-29T12:00:00Z", // 29 Feb
].map(Date.parse);

describe("FEAT-22 stars in the demo", () => {
  it("stars and unstars, on every copy of a repeating task; the list drops finished ones", async () => {
    const h = harness();
    const open = h.store.tasks.filter((t) => t.status !== "Complete" && t.template_id === null);
    const starred = async () => ((await h.call("GET", "/tasks/starred", { tz: "UTC" })).json.data as { task_id: string }[]).map((t) => t.task_id);
    expect(await starred()).toEqual([]);
    const res = await h.call("PATCH", `/tasks/${open[0].task_id}/star`, undefined, { starred: true });
    expect(res.json.data).toMatchObject({ task_id: open[0].task_id, starred: true });
    expect(await starred()).toEqual([open[0].task_id]);
    await h.call("PATCH", `/tasks/update-task-status/${open[0].task_id}/status/Complete`);
    expect(await starred()).toEqual([]);
    expect((await h.call("PATCH", "/tasks/nope/star", undefined, { starred: true })).status).toBe(404);
    expect((await h.call("PATCH", `/tasks/${open[1].task_id}/star`, undefined, {})).status).toBe(400);
  });
});

describe("FEAT-23 list sorts in the demo", () => {
  it("keeps each list's sort, and its manual order until a new one is sent", async () => {
    const h = harness();
    const [a, b] = h.store.tasks.map((t) => t.task_id);
    const put = (body: unknown) => h.call("PUT", "/tasks/sorts", undefined, body);
    expect((await h.call("GET", "/tasks/sorts")).json.data).toEqual([]);
    await put({ list: "today", field: "manual", dir: "asc", order: [b, a, "nope"] });
    await put({ list: "today", field: "title", dir: "desc" });
    expect((await h.call("GET", "/tasks/sorts")).json.data).toEqual([{ list: "today", field: "title", dir: "desc", order: [b, a] }]);
    expect((await put({ list: "today", field: "colour", dir: "asc" })).status).toBe(400);
  });
});

describe("S1: seed invariants at any moment", () => {
  it.each(CLOCKS)("clock %s", (now) => {
    const clock = fixedClock(now);
    const store = createDemoStore(buildSeed(clock));
    const w = windowFor(now);
    const start = Date.parse(w.start);
    const end = Date.parse(w.end);
    const listed = tasksInWindow(store, start, end);
    expect(listed.some((t) => t.status === "Pending" && t.due !== null && t.due >= now && t.due <= now + DAY_MS)).toBe(true);
    expect(listed.some((t) => t.status === "Pending" && t.due !== null && t.due < start)).toBe(true);
    expect(store.tasks.some((t) => t.completedAt !== null && t.completedAt >= utcDay(now) && t.completedAt <= now)).toBe(true);
    expect(analytics.streak(store, clock).count).toBeGreaterThanOrEqual(5);
    const d = new Date(now);
    const dist = analytics.distribution(store, d.getUTCMonth() + 1, d.getUTCFullYear());
    expect(dist.reduce((n, x) => n + x.value, 0)).toBeGreaterThanOrEqual(1);
    expect(dist.some((x) => x.value === 0)).toBe(true); // a project with no completions
    expect(store.tasks.every((t) => t.completedAt === null || t.completedAt <= now)).toBe(true);
    expect(JSON.stringify(store.tasks) + JSON.stringify(store.projects)).not.toMatch(/@(?!example\.invalid)/);
  });

  it("has 3 projects in a fixed creation order and two tasks with subtasks (one partly complete)", () => {
    const store = createDemoStore(buildSeed(fixedClock(NOON)));
    expect(store.projects.map((p) => p.createdAt)).toEqual([...store.projects.map((p) => p.createdAt)].sort((a, b) => a - b));
    expect(store.projects).toHaveLength(3);
    const withSubs = store.tasks.filter((t) => t.subtasks.length > 0);
    expect(withSubs).toHaveLength(2);
    expect(withSubs.some((t) => t.subtasks.some((s) => s.status === "Complete") && t.subtasks.some((s) => s.status === "Pending"))).toBe(true);
  });
});

describe("D2: every handler's response satisfies the real zod schema", () => {
  const parseAll = async (h: ReturnType<typeof harness>, label: string) => {
    const { call, w, U } = h;
    const d = new Date(NOON);
    const month = d.getUTCMonth() + 1;
    const cases: [string, string, Record<string, string | number> | undefined, ZodType][] = [
      ["GET", `/projects/getAll${U}`, undefined, ProjectListItemSchema.array()],
      ["GET", `/tasks/getTasksByUser${U}`, { startDate: w.start, endDate: w.end }, TaskListItemSchema.array()],
      ["GET", `/tasks/getDashboardData${U}`, { startDate: w.start, endDate: w.end }, DashboardDataSchema],
      ["GET", `/tasks/completion-trend${U}`, { startDate: "2026-11-09", endDate: "2026-11-15" }, TrendPointSchema.array()],
      ["GET", `/tasks/task-distribution${U}`, { month, year: "2026" }, DistributionSchema.array()],
      ["GET", `/tasks/streak${U}`, undefined, StreakSchema],
      ["GET", `/tasks/streak${U}`, { tz: "Asia/Manila" }, StreakSchema],
      // R6 (BE R6a §2)
      ["GET", `/tasks/today${U}`, { tz: "America/New_York" }, TodaySchema],
      ["GET", `/tasks/month${U}`, { month: "2026-11", tz: "Asia/Manila" }, MonthSchema],
    ];
    for (const [m, p, q, schema] of cases) {
      const r = await call(m, p, q);
      expect(r.status, `${label} ${p}`).toBe(200);
      expect(r.json.status).toBe("success");
      const parsed = schema.safeParse(r.json.data);
      expect(parsed.success, `${label} ${p}: ${JSON.stringify(parsed.success ? "" : parsed.error.issues.slice(0, 3))}`).toBe(true);
    }
  };

  it("seed", async () => parseAll(harness(), "seed"));

  it("after writes", async () => {
    const h = harness();
    const created = await h.call("POST", "/tasks/create", undefined, { title: "New one", priority: "High", status: "Pending", isRecurring: false, due_date: new Date(NOON + HOUR_MS).toISOString() });
    expect(TaskListItemSchema.safeParse(created.json.data).success).toBe(true);
    const id = (created.json.data as { task_id: string }).task_id;
    const sub = await h.call("POST", "/tasks/createSubTask", undefined, { task_id: id, title: "A sub", status: "Pending" });
    expect(SubTaskSchema.safeParse(sub.json.data).success).toBe(true);
    const upd = await h.call("PATCH", `/tasks/${id}`, undefined, { description: null, status: "Complete" });
    expect(TaskListItemSchema.safeParse(upd.json.data).success).toBe(true);
    await h.call("DELETE", "/tasks/deleteRecurringTasks/TMP-demo-1");
    await parseAll(h, "after writes");
  });
});

describe("D3: fake semantics", () => {
  it("create validates with the real request schema", async () => {
    const h = harness();
    const bad = await h.call("POST", "/tasks/create", undefined, { title: "x", priority: "Nope", status: "Pending", isRecurring: false });
    expect(bad.status).toBe(400);
    const before = h.store.tasks.length;
    const ok = await h.call("POST", "/tasks/create", undefined, { title: "Fresh task", priority: "Low", status: "Pending", isRecurring: false });
    expect(ok.status).toBe(200);
    expect(h.store.tasks).toHaveLength(before + 1);
    expect((await h.list()).some((t) => t.title === "Fresh task")).toBe(true);
  });

  it("update, status and delete", async () => {
    const h = harness();
    const first = (await h.list())[0];
    await h.call("PATCH", `/tasks/${first.task_id}`, undefined, { title: "Renamed", due_date: null });
    expect((await h.list()).find((t) => t.task_id === first.task_id)?.title).toBe("Renamed");
    expect((await h.call("PATCH", `/tasks/update-task-status/${first.task_id}/status/Complete`)).status).toBe(200);
    expect((await h.list()).find((t) => t.task_id === first.task_id)?.status).toBe("Complete");
    expect((await h.call("DELETE", `/tasks/${first.task_id}`)).status).toBe(200);
    expect((await h.list()).some((t) => t.task_id === first.task_id)).toBe(false);
    expect((await h.call("DELETE", `/tasks/${first.task_id}`)).status).toBe(404);
  });

  it("a subtask completing the parent: subtask call, then the client's parent call", async () => {
    const h = harness();
    const parent = (await h.list()).find((t) => t.subInstances.length === 2)!;
    for (const s of parent.subInstances) {
      await h.call("PATCH", `/tasks/update-subtask-status/${s.taskSubInstance_id}/status/Complete`);
    }
    // The fake does not cascade: the parent only changes through its own call.
    expect((await h.list()).find((t) => t.task_id === parent.task_id)?.status).toBe("Pending");
    await h.call("PATCH", `/tasks/update-task-status/${parent.task_id}/status/Complete`);
    const after = (await h.list()).find((t) => t.task_id === parent.task_id)!;
    expect(after.status).toBe("Complete");
    expect(after.subInstances.every((s) => s.status === "Complete")).toBe(true);
    // and deleting a subtask works
    const other = (await h.list()).find((t) => t.subInstances.length > 0 && t.task_id !== parent.task_id);
    if (other) expect((await h.call("DELETE", `/tasks/subTask/${other.subInstances[0].taskSubInstance_id}`)).status).toBe(200);
  });

  it("counts, streak and today are recomputed after toggles", async () => {
    const h = harness();
    const summary = async () => (await h.call("GET", `/tasks/getDashboardData${h.U}`, { startDate: h.w.start, endDate: h.w.end })).json.data as { pending_tasks: number; complete_tasks: number };
    const streak = async () => (await h.call("GET", `/tasks/streak${h.U}`, { tz: "UTC" })).json.data as { count: number; longest: number; isLongest: boolean; newMilestoneToday: boolean; nextMilestone: number | null };
    const today = async () => (await h.call("GET", `/tasks/today${h.U}`, { tz: "UTC" })).json.data as { doneCount: number; plannedCount: number; doneToday: { title: string }[] };
    const before = await summary();
    // Board 18's filled state: a 5-day streak that is the longest and new today, 2 days to 7.
    expect(await streak()).toEqual({ count: 5, longest: 5, isLongest: true, newMilestoneToday: true, nextMilestone: 7 });
    const t0 = await today();
    expect(t0.doneToday.map((d) => d.title)).toEqual(["Send the invoice", "Daily review", "Water the plants", "Reply to Marta"]);
    expect(t0.doneCount).toBe(4);
    const done = h.store.tasks.filter((t) => t.status === "Complete" && t.completedAt! > NOON - 3_600_000);
    expect(done).toHaveLength(4);
    for (const t of done) await h.call("PATCH", `/tasks/update-task-status/${t.task_id}/status/Pending`);
    const mid = await summary();
    expect(mid.pending_tasks).toBeGreaterThan(before.pending_tasks);
    expect(mid.complete_tasks).toBe(before.complete_tasks - 4);
    expect((await streak()).count).toBe(4); // yesterday's run still counts until today ends
    expect((await today()).doneCount).toBe(0);
    for (const t of done) await h.call("PATCH", `/tasks/update-task-status/${t.task_id}/status/Complete`);
    expect(await summary()).toEqual(before);
    expect((await streak()).count).toBe(5);
    expect((await today()).doneCount).toBe(4);
  });

  it("RD-5: today's leftToday lists what is due today and not done, by due time, with the recurring flag", async () => {
    const h = harness();
    const t = (await h.call("GET", `/tasks/today${h.U}`, { tz: "UTC" })).json.data as {
      plannedCount: number;
      doneCount: number;
      leftToday: { task_id: string; title: string; due_date: string; recurring: boolean }[];
    };
    expect(t.leftToday.length).toBe(t.plannedCount - t.doneCount);
    const dues = t.leftToday.map((l) => Date.parse(l.due_date));
    expect([...dues].sort((a, b) => a - b)).toEqual(dues);
    for (const l of t.leftToday) {
      const row = h.store.tasks.find((r) => r.task_id === l.task_id)!;
      expect(row.status).not.toBe("Complete");
      expect(l.recurring).toBe(row.template_id !== null);
    }
  });

  it("recurring delete removes the template's not-completed instances only", async () => {
    const h = harness();
    await h.call("DELETE", "/tasks/deleteRecurringTasks/TMP-demo-1");
    const left = h.store.tasks.filter((t) => t.template_id === "TMP-demo-1");
    // R6: the seed's instance in the window is done today too (board 18's chips), so two completed ones stay.
    expect(left).toHaveLength(2);
    expect(left.every((t) => t.status === "Complete")).toBe(true);
  });

  it("distribution and month follow the store; a future month and a bad zone are 400", async () => {
    const h = harness();
    const q = { month: 11, year: 2026 };
    const dist = async () => (await h.call("GET", `/tasks/task-distribution${h.U}`, q)).json.data as { title: string; value: number }[];
    const before = await dist();
    expect(before.map((x) => x.title)).toEqual(h.store.projects.map((p) => p.title));
    const t = h.store.tasks.find((x) => x.title === "Review the launch checklist")!;
    await h.call("PATCH", `/tasks/update-task-status/${t.task_id}/status/Complete`);
    expect((await dist())[0].value).toBe(before[0].value + 1);
    const m = (await h.call("GET", `/tasks/month${h.U}`, { month: "2026-11", tz: "UTC" })).json.data as {
      days: { date: string; count: number }[]; total: number; activeDays: number; bestDay: { date: string; count: number } | null;
    };
    expect(m.days.every((d) => d.count > 0 && d.date.startsWith("2026-11-"))).toBe(true);
    expect(m.total).toBe(m.days.reduce((n, d) => n + d.count, 0));
    expect(m.activeDays).toBe(m.days.length);
    expect(m.bestDay).toEqual({ date: "2026-11-16", count: 5 });
    expect((await h.call("GET", `/tasks/month${h.U}`, { month: "2026-12", tz: "UTC" })).status).toBe(400);
    expect((await h.call("GET", `/tasks/month${h.U}`, { month: "2026-13", tz: "UTC" })).status).toBe(400);
    expect((await h.call("GET", `/tasks/today${h.U}`, { tz: "Mars/Olympus" })).status).toBe(400);
  });
});

describe("router rules", () => {
  it("matches method plus the full anchored path; specific before generic", () => {
    expect(matchRoute("DELETE", "/tasks/subTask/abc")?.route.key).toBe("DELETE /tasks/subTask/:subId");
    expect(matchRoute("DELETE", "/tasks/deleteRecurringTasks/T")?.route.key).toBe("DELETE /tasks/deleteRecurringTasks/:templateId");
    expect(matchRoute("DELETE", "/tasks/abc")?.route.key).toBe("DELETE /tasks/:taskId");
    expect(matchRoute("PATCH", "/tasks/abc")?.route.key).toBe("PATCH /tasks/:taskId");
    expect(matchRoute("GET", "/tasks/abc")).toBeNull();
    expect(matchRoute("GET", "/x/tasks/streak/demo-user")).toBeNull();
    expect(matchRoute("GET", "/tasks/streak/demo-user/extra")).toBeNull();
    expect(matchRoute("GET", "/tasks/task-distribution/demo-user/months")?.route.key).toBe("GET /tasks/task-distribution/:userId/months");
    expect(matchRoute("GET", "/tasks/task-distribution/demo-user")?.route.key).toBe("GET /tasks/task-distribution/:userId");
    expect(matchRoute("POST", "/tasks/streak/demo-user")).toBeNull();
    expect(matchRoute("PATCH", "/tasks/subTask/abc")?.route.key).toBe("PATCH /tasks/subTask/:subId");
    expect(ROUTES).toHaveLength(39); // FEAT-30: the description // FEAT-26: the tags, a task's tags and the list filters // FEAT-25: the repeat rule (2) // FEAT-23: the list sorts // FEAT-22: the starred list and the star // SUB-01: subtask rename // UX-07: distribution months // R6: the heat map route went; today and month came // R3 added overview, summary and the focus POST; R4 notifications (4), preferences (2), password, delete
  });

  it("decodes each segment once", async () => {
    const h = harness();
    const t = h.store.tasks[0];
    t.task_id = "id with/slash";
    expect((await h.call("DELETE", `/tasks/${encodeURIComponent("id with/slash")}`)).status).toBe(200);
  });

  it("other users get 403, bad status 400, unknown routes 501 with the fixed body", async () => {
    const h = harness();
    expect((await h.call("GET", "/tasks/streak/someone-else")).status).toBe(403);
    expect((await h.call("GET", "/projects/getAll/someone-else")).status).toBe(403);
    const t = h.store.tasks[0].task_id;
    expect((await h.call("PATCH", `/tasks/update-task-status/${t}/status/Bogus`)).status).toBe(400);
    expect((await h.call("PATCH", `/tasks/update-subtask-status/x/status/Bogus`)).status).toBe(400);
    const nope = await h.transport({ method: "GET", path: "/user/get/demo-user", signal: new AbortController().signal, timeoutMs: 1 });
    expect(nope).toEqual({ status: 501, text: '{"message":"Not available in the demo"}' });
    expect(h.transport.hits.at(-1)).toBe("UNMATCHED GET /user/get/demo-user");
  });

  it("rejects malformed query values", async () => {
    const h = harness();
    expect((await h.call("GET", `/tasks/getDashboardData${h.U}`, { startDate: "nope", endDate: h.w.end })).status).toBe(400);
    expect((await h.call("GET", `/tasks/task-distribution${h.U}`, { month: 13, year: 2026 })).status).toBe(400);
  });

  it("a retired store refuses writes", async () => {
    const h = harness();
    h.store.retire();
    expect((await h.call("POST", "/tasks/create", undefined, { title: "Nope nope", priority: "Low", status: "Pending", isRecurring: false })).status).toBe(503);
  });
});
