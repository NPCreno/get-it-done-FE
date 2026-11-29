import { describe, expect, it } from "vitest";
import { CreateFocusSessionRequestSchema, SetProjectStatusRequestSchema } from "../requests";
import { FocusSessionSchema, ProjectSummarySchema, ProjectTaskSchema, ProjectsOverviewSchema } from "../responses";

/**
 * R3 (RB-1): the overview, the summary and the focus session, against the shapes in R3a's hand-over note
 * (`be-r3a-project-progress-focus.md`).
 */

const overviewRow = {
  project_id: "8d1c1f39-3f0b-4f43-9d0a-6f8d3c7c2b10",
  title: "Website refresh",
  description: "New homepage, About and Contact pages before the December newsletter goes out.",
  color: "#FFDAB9",
  colorLabel: "Peach",
  due_date: "2026-11-30T00:00:00.000Z",
  createdAt: "2026-10-19T09:12:00.000Z",
  status: "active",
  finishedAt: null,
  total: 12,
  done: 7,
  nextTask: { task_id: "f3b0c1de-6a1b-4d1e-9a51-0b5d7d2e8a11", title: "Write the About page draft", due_date: "2026-11-30T12:00:00.000Z" },
  focusMinutes: 200,
};

export const OVERVIEW_FIXTURE = {
  projects: [overviewRow, { ...overviewRow, project_id: "p2", title: null, status: "finished", finishedAt: "2026-11-26T10:00:00.000Z", nextTask: null }],
  shared: [{ ...overviewRow, project_id: "p3", owner_username: "jo" }],
  counts: { active: 6, finished: 2, archived: 1, finishedThisMonth: 2 },
  week: { tasksDone: 27, focusMinutes: 550 },
};

export const SUMMARY_FIXTURE = {
  ...overviewRow,
  role: "owner",
  owner_username: "rence",
  open: 5,
  sessions: 8,
  lastWorkedAt: "2026-11-30T02:40:00.000Z",
  taskSessions: { "f3b0c1de-6a1b-4d1e-9a51-0b5d7d2e8a11": 1 },
};

describe("R3 response schemas", () => {
  it("the overview parses; a null title reads as ''; a shared row has its owner", () => {
    const o = ProjectsOverviewSchema.parse(OVERVIEW_FIXTURE);
    expect(o.projects[1].title).toBe("");
    expect(o.projects[1].nextTask).toBeNull();
    expect(o.shared[0].owner_username).toBe("jo");
    expect(o.week.focusMinutes).toBe(550);
  });

  it("an unknown status fails (never shown as Active by accident)", () => {
    expect(ProjectsOverviewSchema.safeParse({ ...OVERVIEW_FIXTURE, projects: [{ ...overviewRow, status: "paused" }] }).success).toBe(false);
  });

  it("the summary parses; role is owner or member", () => {
    const s = ProjectSummarySchema.parse(SUMMARY_FIXTURE);
    expect(s.taskSessions["f3b0c1de-6a1b-4d1e-9a51-0b5d7d2e8a11"]).toBe(1);
    expect(ProjectSummarySchema.safeParse({ ...SUMMARY_FIXTURE, role: "admin" }).success).toBe(false);
    expect(ProjectSummarySchema.parse({ ...SUMMARY_FIXTURE, lastWorkedAt: null }).lastWorkedAt).toBeNull();
  });

  it("a task row carries completedAt; an older backend without it still parses (null)", () => {
    const base = {
      id: "1",
      task_id: "t",
      title: "x",
      description: null,
      priority: "Medium",
      status: "Complete",
      due_date: null,
      createdAt: "2026-11-01T00:00:00.000Z",
      updatedAt: "2026-11-02T00:00:00.000Z",
      deletedAt: null,
      project_id: "p",
    };
    expect(ProjectTaskSchema.parse({ ...base, completedAt: "2026-11-02T00:00:00.000Z" }).completedAt).toBe("2026-11-02T00:00:00.000Z");
    expect(ProjectTaskSchema.parse(base).completedAt).toBeNull();
  });

  it("the focus session response", () => {
    const r = FocusSessionSchema.parse({ id: "s1", clientId: "c1", minutes: 25, taskId: null, projectId: null, endedAt: "2026-11-30T10:25:00.000Z" });
    expect(r.minutes).toBe(25);
  });
});

describe("R3 request schemas", () => {
  it("status is one of the three", () => {
    expect(SetProjectStatusRequestSchema.safeParse({ status: "finished" }).success).toBe(true);
    expect(SetProjectStatusRequestSchema.safeParse({ status: "deleted" }).success).toBe(false);
  });

  it("a focus session needs a uuid clientId and 1–180 whole minutes", () => {
    const ok = { clientId: "00000000-0000-4000-8000-000000000001", startedAt: "2026-11-30T10:00:00.000Z", endedAt: "2026-11-30T10:25:00.000Z", minutes: 25 };
    expect(CreateFocusSessionRequestSchema.safeParse(ok).success).toBe(true);
    expect(CreateFocusSessionRequestSchema.safeParse({ ...ok, clientId: "abc" }).success).toBe(false);
    expect(CreateFocusSessionRequestSchema.safeParse({ ...ok, minutes: 0 }).success).toBe(false);
    expect(CreateFocusSessionRequestSchema.safeParse({ ...ok, minutes: 181 }).success).toBe(false);
    expect(CreateFocusSessionRequestSchema.safeParse({ ...ok, minutes: 2.5 }).success).toBe(false);
  });
});

describe("R3 schemas match the vendored contract (RB-1)", async () => {
  const contract = (await import("../api-contract.json")).default as unknown as {
    projects: { statuses: string[]; roles: string[]; fields: Record<string, string[]> };
    focus: { minutesMin: number; minutesMax: number; fields: { body: string[]; session: string[] } };
    tasks: { fields: { completion: string[] } };
  };
  const { PROJECT_ROLES, PROJECT_STATUSES } = await import("../enums");
  const { NextTaskSchema, ProjectOverviewRowSchema } = await import("../responses");
  const keys = (shape: Record<string, unknown>) => Object.keys(shape).sort();

  it("statuses and roles", () => {
    expect([...PROJECT_STATUSES]).toEqual(contract.projects.statuses);
    expect([...PROJECT_ROLES]).toEqual(contract.projects.roles);
  });

  it("field lists", () => {
    const F = contract.projects.fields;
    expect(keys(ProjectOverviewRowSchema.shape)).toEqual([...F.overviewRow, ...F.sharedRowExtra].sort());
    expect(keys(NextTaskSchema.shape)).toEqual([...F.nextTask].sort());
    expect(keys(ProjectsOverviewSchema.shape)).toEqual([...F.overview].sort());
    expect(keys(ProjectsOverviewSchema.shape.counts.shape)).toEqual([...F.counts].sort());
    expect(keys(ProjectsOverviewSchema.shape.week.shape)).toEqual([...F.week].sort());
    expect(keys(ProjectSummarySchema.shape)).toEqual([...F.overviewRow, ...F.summaryExtra].sort());
    expect(keys(CreateFocusSessionRequestSchema.shape)).toEqual([...contract.focus.fields.body].sort());
    expect(keys(FocusSessionSchema.shape)).toEqual([...contract.focus.fields.session].sort());
    for (const f of contract.tasks.fields.completion) expect(ProjectTaskSchema.shape).toHaveProperty(f);
  });

  it("minutes bounds", () => {
    const ok = { clientId: "00000000-0000-4000-8000-000000000001", startedAt: "2026-11-30T10:00:00.000Z", endedAt: "2026-11-30T13:00:00.000Z" };
    expect(CreateFocusSessionRequestSchema.safeParse({ ...ok, minutes: contract.focus.minutesMin }).success).toBe(true);
    expect(CreateFocusSessionRequestSchema.safeParse({ ...ok, minutes: contract.focus.minutesMax }).success).toBe(true);
  });
});
