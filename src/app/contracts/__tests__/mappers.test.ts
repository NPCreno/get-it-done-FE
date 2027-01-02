import { describe, expect, it } from "vitest";
import {
  toCreateProjectRequest,
  toCreateSubTaskRequest,
  toCreateTaskRequest,
  toIso,
  toProfileUpdateRequest,
  toSignupRequest,
  toUpdateProjectRequest,
  toUpdateTaskRequest,
} from "../mappers";
import {
  CreateProjectRequestSchema,
  CreateSubTaskRequestSchema,
  CreateTaskRequestSchema,
  CreateUserRequestSchema,
  UpdateProjectRequestSchema,
  UpdateTaskRequestSchema,
  UpdateUserRequestSchema,
} from "../requests";
import type { ProfileFormValues, ProjectFormValues, SubTaskFormValues, TaskFormValues } from "../forms";
import { newDraft, planRepeat, type RepeatDraft } from "@/lib/repeatDraft";

const task = (over: Partial<TaskFormValues> = {}): TaskFormValues => ({
  project_id: "",
  project_title: "",
  project_color: "",
  project: "",
  title: "Write report",
  description: "",
  priority: "High",
  status: "Pending",
  due_date: null,
  repeat: newDraft("never", "2026-02-01"),
  ...over,
});

const project = (over: Partial<ProjectFormValues> = {}): ProjectFormValues => ({
  title: "Website",
  description: "",
  color: "#336699",
  colorLabel: "Blue",
  due_date: null,
  ...over,
});

const START = "2026-02-01T00:00:00.000Z";

describe("no user_id in any create body", () => {
  it("task, project, sub-task and signup", () => {
    const bodies = [
      toCreateTaskRequest({ ...task(), user_id: "u1" } as TaskFormValues),
      toCreateProjectRequest({ ...project(), user_id: "u1" } as ProjectFormValues),
      toCreateSubTaskRequest({ title: "Sub", task_id: "t1", due_date: null, status: "Pending", user_id: "u1" } as SubTaskFormValues),
      toSignupRequest({ fullname: "Ann Lee", username: "ann_lee", email: "a@b.co", password: "secret12", user_id: "u1" } as never),
    ];
    for (const b of bodies) expect(Object.keys(b)).not.toContain("user_id");
  });
});

describe("toCreateTaskRequest", () => {
  it("passes its request schema (plain task)", () => {
    const r = CreateTaskRequestSchema.safeParse(toCreateTaskRequest(task({ due_date: START })));
    expect(r.success).toBe(true);
  });

  const repeating = (due: string, over: Partial<RepeatDraft>) =>
    toCreateTaskRequest(task({ due_date: `${due}T12:00:00` }), {
      repeat: planRepeat({ ...newDraft("custom", due), ...over }, due, "2026-02-01"),
    });

  it("FEAT-25: a repeating task carries the rule and its start, and the old words for an older backend", () => {
    const weekly = repeating("2026-02-02", { weekdays: [0, 1] });
    expect(weekly).toMatchObject({
      isRecurring: true,
      repeat: { rrule: "FREQ=WEEKLY;BYDAY=MO,SU", start: "2026-02-02" },
      repeat_every: "Week",
      repeat_days: ["Monday", "Sunday"],
      start_date: toIso("2026-02-02"),
    });
    expect(weekly.due_date).toBeUndefined();
    expect(CreateTaskRequestSchema.safeParse(weekly).success).toBe(true);

    const daily = repeating("2026-02-02", { unit: "day", ends: "until", until: "2026-03-01" });
    expect(daily).toMatchObject({ repeat_every: "Day", end_date: toIso("2026-03-01") });
    expect(daily.repeat_days).toBeUndefined();
    expect(repeating("2026-02-15", { unit: "month", monthOn: "day", monthDay: 15 }).repeat_every).toBe("Month");
  });

  it("FEAT-25: a rule an older backend doesn't know has no old words, so it is refused there, not repeated wrongly", () => {
    for (const over of [
      { interval: 2 },
      { ends: "count" as const, count: 6 },
      { unit: "year" as const },
      { unit: "month" as const, monthOn: "last" as const },
      { unit: "month" as const, monthOn: "day" as const, monthDay: 20 },
    ]) {
      const draft = repeating("2026-02-02", over);
      expect(draft.repeat?.rrule).toBeTruthy();
      expect(draft.repeat_every).toBeUndefined();
      expect(CreateTaskRequestSchema.safeParse(draft).success).toBe(true);
    }
  });

  it("FEAT-33: a first day goes with a due date only, and an edit sends one only when the form has it", () => {
    const first = "2026-02-01T00:00:00.000Z";
    expect(toCreateTaskRequest(task({ due_date: START, start_date: first })).start_date).toBe(first);
    expect(toCreateTaskRequest(task({ due_date: null, start_date: first })).start_date).toBeUndefined();
    const edit = (over: object) => toUpdateTaskRequest({ title: "T", priority: "Low", status: "Pending", due_date: START, ...over });
    expect(edit({})).not.toHaveProperty("start_date");
    expect(edit({ start_date: first })).toMatchObject({ start_date: first, due_date: START });
    expect(edit({ start_date: null }).start_date).toBeNull();
    expect(edit({ start_date: first, due_date: null }).start_date).toBeNull();
  });

  it("a task that never repeats carries its due date and no repeat", () => {
    const plain = toCreateTaskRequest(task({ due_date: START }), { repeat: planRepeat(newDraft("never", "2026-02-01"), null, "2026-02-01") });
    expect(plain).toMatchObject({ due_date: START, isRecurring: false });
    expect(plain.repeat).toBeUndefined();
    expect(plain.start_date).toBeUndefined();
  });

  it("an unknown priority is dropped so the schema rejects it", () => {
    const draft = toCreateTaskRequest(task({ priority: "" }));
    expect(draft.priority).toBeUndefined();
    expect(CreateTaskRequestSchema.safeParse(draft).success).toBe(false);
  });

  it("Date objects and ISO strings both become ISO strings; garbage becomes undefined", () => {
    expect(toIso(new Date(START))).toBe(START);
    expect(toIso(START)).toBe(START);
    expect(toIso("not a date")).toBeUndefined();
    expect(toIso(null)).toBeUndefined();
  });

  it("an explicit project id overrides the form value", () => {
    expect(toCreateTaskRequest(task({ project_id: "a" }), { projectId: "b" }).project_id).toBe("b");
    expect(toCreateTaskRequest(task()).project_id).toBeUndefined();
  });
});

describe("update mappers turn '' back into null so values can be cleared", () => {
  it("task", () => {
    const u = toUpdateTaskRequest({ title: "Hello", priority: "Low", status: "Overdue", due_date: null });
    expect(u).toMatchObject({ due_date: null, status: "Overdue" });
    // FEAT-30: the description has its own save, so this one must not write over it.
    expect(u).not.toHaveProperty("description");
    expect(UpdateTaskRequestSchema.safeParse(u).success).toBe(true);
  });

  it("project", () => {
    const u = toUpdateProjectRequest(project());
    expect(u).toMatchObject({ description: null, due_date: null });
    expect(UpdateProjectRequestSchema.safeParse(u).success).toBe(true);
  });

  it("values that are set are kept", () => {
    const u = toUpdateTaskRequest({ title: "Hello", priority: "High", status: "Pending", due_date: START });
    expect(u).toMatchObject({ title: "Hello", due_date: START });
  });
});

describe("other create mappers pass their schemas", () => {
  it("project", () => {
    expect(CreateProjectRequestSchema.safeParse(toCreateProjectRequest(project({ description: "x", due_date: START }))).success).toBe(true);
  });

  it("sub-task", () => {
    const s: SubTaskFormValues = { title: "Sub", task_id: "task-1", due_date: null, status: "Pending" };
    expect(CreateSubTaskRequestSchema.safeParse(toCreateSubTaskRequest(s)).success).toBe(true);
  });

  it("signup", () => {
    const d = toSignupRequest({ fullname: "Ann Lee", username: "ann_lee", email: "a@b.co", password: "secret12" });
    expect(CreateUserRequestSchema.safeParse(d).success).toBe(true);
  });
});

describe("toProfileUpdateRequest (R4: name and username only)", () => {
  const original = { fullname: "Ann Lee", username: "ann_lee" };
  const values = (over: Partial<ProfileFormValues> = {}): ProfileFormValues => ({
    fullname: "Ann Lee",
    username: "ann_lee",
    ...over,
  });

  it("sends nothing when nothing changed", () => {
    const u = toProfileUpdateRequest(values(), original);
    expect(u).toEqual({});
    expect(UpdateUserRequestSchema.safeParse(u).success).toBe(true);
  });

  it("sends a changed name and username, trimmed", () => {
    const u = toProfileUpdateRequest(values({ fullname: " Ann Marie ", username: "annm" }), original);
    expect(u).toEqual({ fullname: "Ann Marie", username: "annm" });
    expect(UpdateUserRequestSchema.safeParse(u).success).toBe(true);
  });

  it("never sends a password, the switches, theme or appTheme", () => {
    // A stale form value (e.g. from an old object spread) must not reach the request either.
    const stale = { ...values(), password: "newpass1", enableNotifications: true, soundFx: false, theme: "dark", appTheme: "calm" } as ProfileFormValues;
    const u = toProfileUpdateRequest(stale, original);
    expect(u).toEqual({});
  });

  it("the request schema no longer takes a password (the BE answers 400 to it)", () => {
    expect(UpdateUserRequestSchema.safeParse({ password: "newpass1" }).data).toEqual({});
  });
});
