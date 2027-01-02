import type { ZodType, output } from "zod";
import {
  CreateSubTaskRequestSchema,
  CreateTaskRequestSchema,
  SaveDescriptionRequestSchema,
  SaveSortRequestSchema,
  SaveTagFilterRequestSchema,
  SetTaskTagsRequestSchema,
  StarTaskRequestSchema,
  UpdateRepeatRequestSchema,
  UpdateTaskRequestSchema,
} from "@/app/contracts/requests";
import type { TaskStatus } from "@/app/contracts/enums";
import { withSort } from "@/lib/taskSort";
import { nextTagColor, tagKey, withFilter } from "@/lib/tags";
import type { ListSort, SavedDescription, TagFilter, Tags, TaskRepeat } from "@/app/contracts/responses";
import { parseRule, repeatDates } from "@/lib/repeatRule";
import { localDate } from "@/lib/repeating";
import { DAY_MS, iso, utcDay, type Clock } from "./clock";
import { DEMO_USER } from "./seed";
import type { DemoStore, ProjectRow, SubTaskRow, TaskRow } from "./store";

export type Out<T> =
  | { ok: true; data: T; message: string }
  | { ok: false; status: number; message: string | string[] };

const good = <T>(data: T, message: string): Out<T> => ({ ok: true, data, message });
const bad = (status: number, message: string | string[]): Out<never> => ({ ok: false, status, message });

const RETIRED = bad(503, "The demo is not running");
const NO_TASK = bad(404, "Task not found");
const NO_SUBTASK = bad(404, "Subtask not found");

function parse<T extends ZodType>(schema: T, body: unknown): { value: output<T> } | Out<never> {
  const r = schema.safeParse(body);
  if (r.success) return { value: r.data };
  return bad(
    400,
    r.error.issues.map((i) => `${i.path.join(".") || "body"}: ${i.message}`)
  );
}

// ------------------------------------------------------------------- views

export function subTaskView(s: SubTaskRow) {
  return {
    id: String(s.id),
    taskSubInstance_id: s.taskSubInstance_id,
    title: s.title,
    status: s.status,
    due_date: s.due === null ? null : iso(s.due),
    createdAt: iso(s.createdAt),
    updatedAt: iso(s.updatedAt),
  };
}

const projectOf = (store: DemoStore, id: string | null): ProjectRow | undefined =>
  id === null ? undefined : store.projects.find((p) => p.project_id === id);

/** A task's row id as the backend sends it since OPS-04: a uuid string. */
export function demoTaskUuid(n: number): string {
  return `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
}

/** The `getTasksByUser` row shape. */
export function taskView(store: DemoStore, t: TaskRow) {
  return {
    id: demoTaskUuid(t.id),
    task_id: t.task_id,
    title: t.title,
    description: t.description,
    priority: t.priority,
    status: t.status,
    due_date: t.due === null ? null : iso(t.due),
    start_date: t.start == null ? null : iso(t.start),
    createdAt: iso(t.createdAt),
    updatedAt: iso(t.updatedAt),
    deletedAt: null,
    user_id: store.userId,
    project_id: t.project_id,
    project_title: projectOf(store, t.project_id)?.title ?? null,
    template_id: t.template_id,
    subInstances: t.subtasks.map(subTaskView),
    // FEAT-09: the demo has no shared projects: everything is mine, unassigned and deletable.
    creator_username: DEMO_USER.username,
    assignee_id: null,
    assignee_username: null,
    can_delete: true,
    project_owner_username: null,
    completedAt: t.completedAt === null ? null : iso(t.completedAt),
    starred: !!t.starredAt,
    starredAt: t.starredAt ? iso(t.starredAt) : null,
    tags: t.tags ?? [],
  };
}

export function projectView(store: DemoStore, p: ProjectRow) {
  const mine = store.tasks.filter((t) => t.project_id === p.project_id);
  return {
    id: p.id,
    project_id: p.project_id,
    title: p.title,
    description: p.description,
    color: p.color,
    colorLabel: p.colorLabel,
    due_date: p.due === null ? null : iso(p.due),
    createdAt: iso(p.createdAt),
    updatedAt: iso(p.updatedAt),
    deletedAt: null,
    user_id: store.userId,
    task_count: mine.length,
    task_completed: mine.filter((t) => t.status === "Complete").length,
  };
}

// ------------------------------------------------------------------- reads

/** Parses an ISO timestamp query value, or null. */
export function parseInstant(v: unknown): number | null {
  if (typeof v !== "string" || v === "") return null;
  const n = Date.parse(v);
  return Number.isNaN(n) ? null : n;
}

/**
 * Demo list rule (simplified, demo-only): a task is listed when it has no due date, or
 * its due date is inside [start, end] (inclusive), or it is overdue (due before start and
 * not Complete); a Complete task is listed when it is in the window or was completed in
 * the UTC day of `start`'s bucket or later (so "completed today" shows, long history does not).
 */
export function inWindow(t: TaskRow, start: number, end: number): boolean {
  if (t.status === "Complete") {
    if (t.due === null || (t.due >= start && t.due <= end)) return true;
    return t.completedAt !== null && t.completedAt >= utcDay(start);
  }
  return t.due === null || t.due <= end;
}

export function tasksInWindow(store: DemoStore, start: number, end: number): TaskRow[] {
  return store.tasks
    .filter((t) => inWindow(t, start, end))
    .sort((a, b) => (a.due ?? Infinity) - (b.due ?? Infinity) || a.id - b.id);
}

/** FEAT-22: every unfinished starred task, by project, then due date (undated last); one row per repeating task. */
export function starredTasks(store: DemoStore) {
  const place = (t: TaskRow) => {
    const i = store.projects.findIndex((p) => p.project_id === t.project_id);
    return i < 0 ? store.projects.length : i;
  };
  const series = new Set<string>();
  return store.tasks
    .filter((t) => t.starredAt && t.status !== "Complete")
    .sort((a, b) => place(a) - place(b) || (a.due ?? Infinity) - (b.due ?? Infinity) || a.id - b.id)
    .filter((t) => {
      if (t.template_id === null) return true;
      if (series.has(t.template_id)) return false;
      series.add(t.template_id);
      return true;
    })
    .map((t) => ({ ...taskView(store, t), repeat: null }));
}

// ------------------------------------------------------------------ writes

function setStatus(row: { status: TaskStatus; completedAt: number | null; updatedAt: number }, to: TaskStatus, now: number) {
  if (to === "Complete" && row.status !== "Complete") row.completedAt = now;
  if (to !== "Complete") row.completedAt = null;
  row.status = to;
  row.updatedAt = now;
}

const findTask = (store: DemoStore, id: string) => store.tasks.find((t) => t.task_id === id);

function findSub(store: DemoStore, id: string): { task: TaskRow; sub: SubTaskRow } | undefined {
  for (const task of store.tasks) {
    const sub = task.subtasks.find((s) => s.taskSubInstance_id === id);
    if (sub) return { task, sub };
  }
  return undefined;
}

/** The end of a local day, when a repeating task's copy is due. */
const localEnd = (day: string) => new Date(`${day}T23:59:00`).toISOString();

/** FEAT-25: how the one copy the demo has repeats. */
function repeatOf(clock: Clock, t: TaskRow): TaskRepeat {
  const today = localDate(new Date(clock.now()));
  const done = t.template_id && t.status === "Complete" ? 1 : 0;
  return {
    template_id: t.template_id,
    rrule: t.template_id ? (t.rrule ?? "FREQ=DAILY") : null,
    start: t.template_id ? localDate(new Date(t.due ?? t.createdAt)) : null,
    date: t.template_id ? localDate(new Date(t.due ?? t.createdAt)) : null,
    done,
    counted: done,
    min_start: today,
    can_edit: true,
  };
}

export function getRepeat(store: DemoStore, clock: Clock, taskId: string): Out<TaskRepeat> {
  const row = findTask(store, taskId);
  return row ? good(repeatOf(clock, row), "Repeat fetched successfully") : NO_TASK;
}

export function setRepeat(store: DemoStore, clock: Clock, taskId: string, body: unknown): Out<TaskRepeat> {
  if (store.retired) return RETIRED;
  const p = parse(UpdateRepeatRequestSchema, body);
  if (!("value" in p)) return p;
  const row = findTask(store, taskId);
  if (!row) return NO_TASK;
  const { rrule, start } = p.value;
  row.rrule = rrule;
  row.template_id = rrule === null ? null : (row.template_id ?? `TMP-demo-${row.id}`);
  const rule = parseRule(rrule);
  const [first] = rule && start ? repeatDates(rule, start, { limit: 1 }) : [];
  if (first && (row.due === null || localDate(new Date(row.due)) !== first)) row.due = Date.parse(localEnd(first));
  return good(repeatOf(clock, row), "Repeat updated successfully");
}

export function createTask(store: DemoStore, clock: Clock, body: unknown): Out<ReturnType<typeof taskView>> {
  if (store.retired) return RETIRED;
  const p = parse(CreateTaskRequestSchema, body);
  if (!("value" in p)) return p;
  const v = p.value;
  if (v.project_id !== undefined && !projectOf(store, v.project_id)) return bad(404, "Project not found");
  const now = clock.now();
  const id = store.nextId("task");
  const due = v.due_date ?? v.start_date ?? (v.repeat && localEnd(v.repeat.start));
  const row: TaskRow = {
    id,
    task_id: `demo-task-${id}`,
    title: v.title,
    description: v.description ?? null,
    priority: v.priority,
    status: "Pending",
    due: due === undefined ? null : Date.parse(due),
    start: !v.isRecurring && v.start_date ? Date.parse(v.start_date) : null,
    createdAt: now,
    updatedAt: now,
    completedAt: null,
    project_id: v.project_id ?? null,
    // Recurring tasks make ONE instance in the demo (no generation during a session).
    template_id: v.isRecurring ? `TMP-demo-${id}` : null,
    rrule: v.repeat?.rrule ?? null,
    subtasks: [],
  };
  if (v.tags) row.tags = tagIds(store, v.tags);
  setStatus(row, v.status, now);
  store.tasks.push(row);
  return good(taskView(store, row), "Task created successfully");
}

export function updateTask(store: DemoStore, clock: Clock, taskId: string, body: unknown): Out<ReturnType<typeof taskView>> {
  if (store.retired) return RETIRED;
  const p = parse(UpdateTaskRequestSchema, body);
  if (!("value" in p)) return p;
  const row = findTask(store, taskId);
  if (!row) return NO_TASK;
  const v = p.value;
  const now = clock.now();
  if (v.title !== undefined) row.title = v.title;
  if (v.description !== undefined) row.description = v.description === "" ? null : v.description;
  if (v.priority !== undefined) row.priority = v.priority;
  if (v.due_date !== undefined) row.due = v.due_date === null ? null : Date.parse(v.due_date);
  if (v.start_date !== undefined) row.start = v.start_date === null ? null : Date.parse(v.start_date);
  if (row.start != null && (row.due === null || row.due < row.start)) row.start = null;
  if (v.status !== undefined) setStatus(row, v.status, now);
  row.updatedAt = now;
  return good(taskView(store, row), "Task updated successfully");
}

/** FEAT-30: over the text the edit started from, and no other. */
export function saveDescription(store: DemoStore, clock: Clock, taskId: string, body: unknown): Out<SavedDescription> {
  if (store.retired) return RETIRED;
  const p = parse(SaveDescriptionRequestSchema, body);
  if (!("value" in p)) return p;
  const row = findTask(store, taskId);
  if (!row) return NO_TASK;
  const saved = (row.description ?? "") === (p.value.base ?? "");
  if (saved) {
    row.description = p.value.description || null;
    row.updatedAt = clock.now();
  }
  return good({ saved, description: row.description ?? "", by: null }, "Description saved successfully");
}

export function deleteTask(store: DemoStore, taskId: string): Out<null> {
  if (store.retired) return RETIRED;
  const i = store.tasks.findIndex((t) => t.task_id === taskId);
  if (i < 0) return NO_TASK;
  store.tasks.splice(i, 1);
  return good(null, "Task deleted successfully");
}

/** Removes the template's instances that are not Complete (completed history is kept). */
export function deleteRecurring(store: DemoStore, templateId: string): Out<null> {
  if (store.retired) return RETIRED;
  const keep = store.tasks.filter((t) => t.template_id !== templateId || t.status === "Complete");
  if (keep.length === store.tasks.length) return bad(404, "Recurring task not found");
  store.tasks.splice(0, store.tasks.length, ...keep);
  return good(null, "Recurring tasks deleted successfully");
}

export function setTaskStatus(store: DemoStore, clock: Clock, taskId: string, to: TaskStatus): Out<null> {
  if (store.retired) return RETIRED;
  const row = findTask(store, taskId);
  if (!row) return NO_TASK;
  setStatus(row, to, clock.now());
  return good(null, "Task status updated successfully");
}

/** FEAT-22: a repeating task's star is on every copy. */
export function setStar(store: DemoStore, clock: Clock, taskId: string, body: unknown): Out<Record<string, unknown>> {
  if (store.retired) return RETIRED;
  const p = parse(StarTaskRequestSchema, body);
  if (!("value" in p)) return p;
  const row = findTask(store, taskId);
  if (!row) return NO_TASK;
  const at = p.value.starred ? (row.starredAt ?? clock.now()) : null;
  for (const t of store.tasks) if (t === row || (row.template_id !== null && t.template_id === row.template_id)) t.starredAt = at;
  return good(
    { task_id: row.task_id, template_id: row.template_id, starred: at !== null, starredAt: at === null ? null : iso(at) },
    "Star updated"
  );
}

/** FEAT-26: the ids of these names; a name that is no tag yet becomes one. */
function tagIds(store: DemoStore, names: readonly string[]): string[] {
  const ids = names.map((name) => {
    let tag = store.tags.find((t) => tagKey(t.name) === tagKey(name));
    if (!tag) {
      tag = { id: `demo-tag-${store.tags.length + 1}`, name, color: nextTagColor(store.tags.map((t) => t.color)) };
      store.tags.push(tag);
    }
    return tag.id;
  });
  return [...new Set(ids)];
}

export function allTags(store: DemoStore): Tags {
  const count = (id: string) => store.tasks.filter((t) => t.status !== "Complete" && t.tags?.includes(id)).length;
  return {
    tags: store.tags.map((t) => ({ ...t, count: count(t.id) })).sort((a, b) => a.name.localeCompare(b.name)),
    filters: store.tagFilters,
  };
}

export function setTags(store: DemoStore, taskId: string, body: unknown): Out<Record<string, unknown>> {
  if (store.retired) return RETIRED;
  const p = parse(SetTaskTagsRequestSchema, body);
  if (!("value" in p)) return p;
  const row = findTask(store, taskId);
  if (!row) return NO_TASK;
  const tags = tagIds(store, p.value.tags);
  for (const t of store.tasks) if (t === row || (row.template_id !== null && t.template_id === row.template_id)) t.tags = tags;
  return good({ task_id: row.task_id, template_id: row.template_id, tags }, "Tags updated");
}

export function saveTagFilter(store: DemoStore, body: unknown): Out<TagFilter> {
  if (store.retired) return RETIRED;
  const p = parse(SaveTagFilterRequestSchema, body);
  if (!("value" in p)) return p;
  store.tagFilters = withFilter(store.tagFilters, p.value);
  return good(p.value, "Tag filter saved");
}

/** FEAT-23: one list's sort; `order` left out keeps the saved one. */
export function saveSort(store: DemoStore, body: unknown): Out<ListSort> {
  if (store.retired) return RETIRED;
  const p = parse(SaveSortRequestSchema, body);
  if (!("value" in p)) return p;
  const { list, field, dir, order } = p.value;
  const known = new Set(store.tasks.map((t) => t.task_id));
  const saved: ListSort = {
    list,
    field,
    dir,
    order: order ? [...new Set(order)].filter((id) => known.has(id)) : (store.sorts.find((s) => s.list === list)?.order ?? []),
  };
  store.sorts = withSort(store.sorts, saved);
  return good(saved, "Sort saved");
}

export function createSubTask(store: DemoStore, clock: Clock, body: unknown): Out<ReturnType<typeof subTaskView>> {
  if (store.retired) return RETIRED;
  const p = parse(CreateSubTaskRequestSchema, body);
  if (!("value" in p)) return p;
  const v = p.value;
  const parent = findTask(store, v.task_id);
  if (!parent) return NO_TASK;
  const now = clock.now();
  const id = store.nextId("subtask");
  const row: SubTaskRow = {
    id,
    taskSubInstance_id: `demo-subtask-${id}`,
    title: v.title,
    status: "Pending",
    due: v.due_date === undefined ? null : Date.parse(v.due_date),
    createdAt: now,
    updatedAt: now,
    completedAt: null,
  };
  setStatus(row, v.status, now);
  parent.subtasks.push(row);
  return good(subTaskView(row), "Subtask created successfully");
}

export function deleteSubTask(store: DemoStore, subId: string): Out<null> {
  if (store.retired) return RETIRED;
  const hit = findSub(store, subId);
  if (!hit) return NO_SUBTASK;
  hit.task.subtasks.splice(hit.task.subtasks.indexOf(hit.sub), 1);
  return good(null, "Subtask deleted successfully");
}

/** SUB-01: the BE trims and checks 2–100 characters. */
export function renameSubTask(store: DemoStore, subId: string, body: unknown): Out<{ taskSubInstance_id: string; title: string }> {
  if (store.retired) return RETIRED;
  const hit = findSub(store, subId);
  if (!hit) return NO_SUBTASK;
  const raw = (body as { title?: unknown } | null)?.title;
  const title = typeof raw === "string" ? raw.trim() : "";
  if (title.length < 2 || title.length > 100) return bad(400, "title must be 2 to 100 characters");
  hit.sub.title = title;
  return good({ taskSubInstance_id: subId, title }, "Subtask renamed");
}

/** Sets the subtask only. The parent is updated by the client's own follow-up call, as in the real flow. */
export function setSubTaskStatus(store: DemoStore, clock: Clock, subId: string, to: TaskStatus): Out<null> {
  if (store.retired) return RETIRED;
  const hit = findSub(store, subId);
  if (!hit) return NO_SUBTASK;
  setStatus(hit.sub, to, clock.now());
  return good(null, "Subtask status updated successfully");
}

// ------------------------------------------------------------ R3 projects (RB-1)

/** Every demo project is active; the demo has no focus sessions. */
export function overviewRow(store: DemoStore, p: ProjectRow) {
  const mine = store.tasks.filter((t) => t.project_id === p.project_id);
  const next =
    mine
      .filter((t) => t.status !== "Complete")
      .sort((a, b) => (a.due ?? Infinity) - (b.due ?? Infinity) || a.createdAt - b.createdAt)[0] ?? null;
  return {
    project_id: p.project_id,
    title: p.title,
    description: p.description,
    color: p.color,
    colorLabel: p.colorLabel,
    due_date: p.due === null ? null : iso(p.due),
    createdAt: iso(p.createdAt),
    status: "active" as const,
    finishedAt: null,
    total: mine.length,
    done: mine.filter((t) => t.status === "Complete").length,
    nextTask: next ? { task_id: next.task_id, title: next.title, due_date: next.due === null ? null : iso(next.due) } : null,
    focusMinutes: 0,
  };
}

/** GET /projects/overview: the week is the last 7 days (the demo has no time zone). */
export function overview(store: DemoStore, clock: Clock) {
  const since = clock.now() - 7 * DAY_MS;
  return {
    projects: store.projects.map((p) => overviewRow(store, p)),
    shared: [],
    counts: { active: store.projects.length, finished: 0, archived: 0, finishedThisMonth: 0 },
    week: { tasksDone: store.tasks.filter((t) => t.completedAt !== null && t.completedAt >= since).length, focusMinutes: 0 },
  };
}

export function projectSummary(store: DemoStore, projectId: string): Out<Record<string, unknown>> {
  const p = projectOf(store, projectId);
  if (!p) return bad(404, "Project not found");
  const mine = store.tasks.filter((t) => t.project_id === p.project_id);
  const last = Math.max(-Infinity, ...mine.map((t) => t.completedAt ?? -Infinity));
  return good(
    {
      ...overviewRow(store, p),
      role: "owner",
      owner_username: DEMO_USER.username,
      open: mine.filter((t) => t.status !== "Complete").length,
      sessions: 0,
      lastWorkedAt: Number.isFinite(last) ? iso(last) : null,
      taskSessions: {},
    },
    "Project summary fetched successfully"
  );
}

/** POST /focus-sessions: answered, never stored (the demo never posts one; this keeps a stray call offline). */
export function focusSession(store: DemoStore, body: unknown): Out<Record<string, unknown>> {
  const b = (body ?? {}) as { clientId?: unknown; minutes?: unknown; taskId?: unknown; endedAt?: unknown };
  if (typeof b.clientId !== "string" || typeof b.minutes !== "number" || typeof b.endedAt !== "string") return bad(400, "Invalid focus session");
  const task = typeof b.taskId === "string" ? findTask(store, b.taskId) : undefined;
  if (typeof b.taskId === "string" && !task) return NO_TASK;
  return good(
    { id: b.clientId, clientId: b.clientId, minutes: b.minutes, taskId: task?.task_id ?? null, projectId: task?.project_id ?? null, endedAt: b.endedAt },
    "Focus session recorded"
  );
}
