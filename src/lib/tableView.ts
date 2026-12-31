import type { CreateTaskDraft } from "@/app/contracts/mappers";
import {
  TABLE_ALWAYS_SHOWN,
  TABLE_COLUMNS,
  TABLE_WIDTH_MAX,
  TABLE_WIDTH_MIN,
  type TableColumn,
  type TableDue,
  type TableGroup,
  type TableSortField,
  type TaskPriority,
} from "@/app/contracts/enums";
import type { Tag, TableView } from "@/app/contracts/responses";
import type { ITask } from "@/app/interface/ITask";
import { DUE_LABELS, PRIORITY_ORDER, inDueBucket, isOverdue } from "@/lib/boards";
import { parseQuickAdd } from "@/lib/quickAdd";
import { repeatFinished, repeatWords } from "@/lib/repeating";
import { pinStarred } from "@/lib/stars";
import { passesTags, tagsOfRow } from "@/lib/tags";
import { dayOffset, localParts } from "@/lib/whenLabel";

/**
 * FEAT-27 the table (direction A, "Spreadsheet tab"): the pure rules. Columns, filters, groups, sort, the keyboard's
 * moves and which rows are drawn. Nothing here touches the network or the clock: `now` and `tz` come in.
 */

export const ALL_TABLE = "all";
export const projectTable = (projectId: string) => `project:${projectId}`;
/** The project filter's and group's value for tasks without a project. */
export const NO_PROJECT = "none";

export const TABLE_COPY = {
  tab: "Table",
  scope: "Show tasks of",
  thisProject: "This project",
  allProjects: "All projects",
  noProject: "No project",
  filter: "Filter",
  group: "Group",
  groupBy: "Group by",
  columns: "Columns",
  select: "Select",
  clearFilters: "Clear filters",
  anyTag: "Any tag",
  alwaysShown: "always shown",
  dragHint: "drag to reorder",
  savedHere: "Saved for this view.",
  reset: "Reset",
  noMatch: "No tasks match these filters",
  noneOpen: "Nothing open here",
  noneOpenBody: "Every task is done.",
  showDone: "Show done tasks",
  empty: "Nothing here yet",
  emptyBody: "Type in the first row to add your first task.",
  emptyArchived: "This project is archived, so tasks can’t be added.",
  add: "+ Add a task…",
  addHint: "(type and press Enter)",
  saved: "Saved",
  failed: "Couldn’t save",
  tryAgain: "Try again",
  viewFailed: "Couldn’t save this table’s setup. It stays on this device.",
  addedHidden: "Added. The filters hide it here.",
  lockedProject: "Only the person who made this task can move it.",
  lockedArchived: "Archived projects can’t change.",
  lockedRepeatMove: "A repeating task stays in its project.",
  lockedRepeatDue: "The date comes from the repeat. Change the repeat instead.",
  lockedAssignee: "Only a task in a shared project can have an assignee.",
  lockedRepeatAssignee: "A repeating task can’t have an assignee.",
  lockedNotDue: "Not due today.",
} as const;

export const GROUP_LABELS: Record<TableGroup, string> = { none: "None", project: "Project", priority: "Priority", due: "Due date" };
export const STATUS_OPTIONS = { open: "Open", done: "Done", all: "All" } as const;

// -------------------------------------------------------------------- columns

export const COLUMN_INFO: Record<TableColumn, { label: string; width: number }> = {
  done: { label: "Done", width: 48 },
  star: { label: "Star", width: 48 },
  title: { label: "Title", width: 240 },
  project: { label: "Project", width: 140 },
  priority: { label: "Priority", width: 110 },
  due: { label: "Due date", width: 140 },
  tags: { label: "Tags", width: 160 },
  assignee: { label: "Assignee", width: 130 },
  subtasks: { label: "Subtasks", width: 86 },
  repeat: { label: "Repeat", width: 140 },
};
/** These stay in front while the rest scrolls sideways, so they keep their places. */
export const FROZEN: readonly TableColumn[] = ["done", "star", "title"];
export const GUTTER = 28;
/** The phone's one frozen column: the check and the title. */
export const PHONE_TITLE = 190;
export const isAlwaysShown = (id: TableColumn) => (TABLE_ALWAYS_SHOWN as readonly string[]).includes(id);
export const canSort = (id: TableColumn): id is TableSortField => id !== "done" && id !== "star";
export const clampWidth = (w: number) => Math.round(Math.min(TABLE_WIDTH_MAX, Math.max(TABLE_WIDTH_MIN, w)));

type ColumnPref = TableView["columns"][number];

/** Every column once: the frozen ones first, then the saved order; one the save doesn't know goes in its usual place. */
export function fullColumns(saved: readonly ColumnPref[]): ColumnPref[] {
  const pref = (id: TableColumn): ColumnPref => {
    const p = saved.find((c) => c.id === id);
    return { id, width: p?.width ?? null, hidden: !!p?.hidden && !isAlwaysShown(id) };
  };
  const order = saved.map((c) => c.id).filter((id, i, all) => !FROZEN.includes(id) && all.indexOf(id) === i);
  TABLE_COLUMNS.forEach((id, i) => {
    if (FROZEN.includes(id) || order.includes(id)) return;
    const before = TABLE_COLUMNS.slice(0, i).reverse().find((x) => order.includes(x));
    order.splice(before ? order.indexOf(before) + 1 : 0, 0, id);
  });
  return [...FROZEN, ...order].map(pref);
}

export const defaultView = (list: string): TableView => ({
  list,
  filters: { status: "open", priority: [], due: [], projects: [], tags: [], match: "all" },
  group: list === ALL_TABLE ? "project" : "none",
  sort: null,
  columns: fullColumns([]),
});

export const fullView = (saved: TableView | undefined, list: string): TableView =>
  saved ? { ...saved, columns: fullColumns(saved.columns) } : defaultView(list);

export interface Col {
  id: TableColumn;
  label: string;
  width: number;
  frozen: boolean;
}

/**
 * The columns drawn, widths settled. The title takes what is left of `room` until it is given a width of its own. The
 * Project column shows only for all projects, Assignee only where a project is shared.
 */
export function drawnColumns(view: TableView, o: { all: boolean; shared: boolean; phone: boolean; room: number }): Col[] {
  const cols = view.columns
    .filter((c) => !c.hidden && (c.id !== "project" || o.all) && (c.id !== "assignee" || o.shared))
    .filter((c) => !o.phone || (c.id !== "done" && c.id !== "star"))
    .map((c) => ({
      id: c.id,
      label: c.id === "title" && o.phone ? "Task" : COLUMN_INFO[c.id].label,
      width: o.phone && c.id === "title" ? PHONE_TITLE : (c.width ?? COLUMN_INFO[c.id].width),
      frozen: FROZEN.includes(c.id),
    }));
  const title = cols.find((c) => c.id === "title");
  const own = view.columns.find((c) => c.id === "title")?.width != null;
  if (title && !own && !o.phone) {
    const others = cols.reduce((n, c) => (c === title ? n : n + c.width), GUTTER);
    title.width = Math.max(title.width, Math.floor(o.room - others));
  }
  return cols;
}

export const withWidth = (view: TableView, id: TableColumn, width: number | null): TableView => ({
  ...view,
  columns: view.columns.map((c) => (c.id === id ? { ...c, width: width === null ? null : clampWidth(width) } : c)),
});
export const withHidden = (view: TableView, id: TableColumn, hidden: boolean): TableView => ({
  ...view,
  columns: view.columns.map((c) => (c.id === id ? { ...c, hidden: hidden && !isAlwaysShown(id) } : c)),
});
/** Puts one column where another one is; the frozen ones stay put. */
export function withMoved(view: TableView, id: TableColumn, over: TableColumn): TableView {
  if (FROZEN.includes(id) || FROZEN.includes(over)) return view;
  const from = view.columns.findIndex((c) => c.id === id);
  const to = view.columns.findIndex((c) => c.id === over);
  const columns = [...view.columns];
  columns.splice(to, 0, ...columns.splice(from, 1));
  return { ...view, columns };
}

/** A header's click: up, down, off (back to the manual order). */
export function nextSort(sort: TableView["sort"], field: TableSortField): TableView["sort"] {
  if (sort?.field !== field) return { field, dir: "asc" };
  return sort.dir === "asc" ? { field, dir: "desc" } : null;
}

// -------------------------------------------------------------------- one task

export interface TableCtx {
  now: Date;
  tz?: string;
  tags: readonly Tag[];
  /** Project titles by id, in the page's order. */
  projects: ReadonlyMap<string, string>;
}

/** The day a row shows: a repeating task ticked today shows its next one. */
export function rowDue(t: ITask): string | null {
  const next = t.status === "Complete" ? t.repeat?.next_date : null;
  if (!next) return t.due_date;
  const [y, m, d] = next.split("-").map(Number);
  return new Date(y, m - 1, d, 23, 59).toISOString();
}

const forDue = (t: ITask) => ({ status: t.repeat && t.status === "Complete" ? ("Pending" as const) : t.status, due_date: rowDue(t) });
/** Still to do. A repeating task is, also once today's copy is ticked, until its last time. */
export const isOpenRow = (t: ITask): boolean => (t.repeat ? !repeatFinished(t) : t.status !== "Complete");
export const isLate = (t: ITask, now: Date): boolean => isOverdue(forDue(t), now);

const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

/** "Mon, Jan 4"; another year than this one, once it is half a year away, is written too. */
export function dayText(d: Date | string, ctx: Pick<TableCtx, "now" | "tz">, weekday = true): string {
  const p = localParts(new Date(d), ctx.tz);
  const off = dayOffset(d, ctx.now, ctx.tz);
  const year = p.year === localParts(ctx.now, ctx.tz).year || (off >= 0 && off < 180) ? "" : `, ${p.year}`;
  return `${weekday ? `${WEEKDAYS[p.weekday]}, ` : ""}${MONTHS[p.month - 1]} ${p.day}${year}`;
}

export interface DueText {
  late: boolean;
  text: string;
}
/** "Today", "Mon, Jan 4", "No date"; overdue: the word, then "Dec 29". */
export function dueText(t: ITask, ctx: Pick<TableCtx, "now" | "tz">): DueText {
  const due = rowDue(t);
  if (!due || Number.isNaN(Date.parse(due))) return { late: false, text: "No date" };
  const today = dayOffset(due, ctx.now, ctx.tz) === 0;
  if (isLate(t, ctx.now)) return { late: true, text: today ? "Today" : dayText(due, ctx, false) };
  return { late: false, text: today ? "Today" : dayText(due, ctx) };
}

/** "Every 2 wks · Mon"; a copy without its rule (a task in no project) says only that it repeats. */
export function repeatCell(t: ITask, today: string): string | null {
  if (t.repeat) return repeatWords(t.repeat, today).short;
  return t.template_id ? "Repeats" : null;
}

export const assigneeName = (t: ITask, me: string): string | null =>
  t.assignee_id ? (t.assignee_id === me ? "You" : t.assignee_username || "Someone") : null;

/** "2/5" and its done part; null without subtasks. */
export function subtaskCount(t: ITask): { done: number; total: number } | null {
  const all = t.subInstances ?? [];
  return all.length ? { done: all.filter((s) => s.status === "Complete").length, total: all.length } : null;
}

/** Tasks in no project come as one row per copy: only the next open one of a repeating task stays (else its last one). */
export function oneRowPerSeries(tasks: readonly ITask[]): ITask[] {
  const best = new Map<string, ITask>();
  const at = (t: ITask) => (t.due_date ? Date.parse(t.due_date) : 0);
  for (const t of tasks) {
    if (!t.template_id) continue;
    const b = best.get(t.template_id);
    const open = t.status !== "Complete";
    const bOpen = b && b.status !== "Complete";
    if (!b || (open && !bOpen) || (open === bOpen && (open ? at(t) < at(b) : at(t) > at(b)))) best.set(t.template_id, t);
  }
  return tasks.filter((t) => !t.template_id || best.get(t.template_id) === t);
}

// -------------------------------------------------------------------- filters

type Filters = TableView["filters"];

export function passesFilters(t: ITask, f: Filters, ctx: Pick<TableCtx, "now" | "tz">): boolean {
  if (f.status === "open" ? !isOpenRow(t) : f.status === "done" && t.status !== "Complete") return false;
  if (f.priority.length && !f.priority.includes(t.priority)) return false;
  if (f.due.length && !f.due.some((b) => inDueBucket(forDue(t), b, ctx))) return false;
  if (f.projects.length && !f.projects.includes(t.project_id ?? NO_PROJECT)) return false;
  return passesTags(t, f);
}

/** Filters without what is gone (a deleted tag or project), so they can't hide everything for no visible reason. */
export function liveFilters(f: Filters, ctx: Pick<TableCtx, "tags" | "projects">, all: boolean): Filters {
  return {
    ...f,
    projects: all ? f.projects.filter((p) => p === NO_PROJECT || ctx.projects.has(p)) : [],
    tags: f.tags.filter((id) => ctx.tags.some((t) => t.id === id)),
  };
}

/** "Filter · 2": every value picked. Open tasks is where a table starts, so it doesn't count. */
export const filterCount = (f: Filters): number =>
  (f.status === "open" ? 0 : 1) + f.priority.length + f.due.length + f.projects.length + f.tags.length;

/** "Open · High · Overdue": what the filters ask for, for the empty table. */
export function filterWordsOf(f: Filters, ctx: Pick<TableCtx, "tags" | "projects">): string {
  return [
    STATUS_OPTIONS[f.status],
    ...f.priority,
    ...f.due.map((d) => DUE_LABELS[d]),
    ...f.projects.map((p) => (p === NO_PROJECT ? TABLE_COPY.noProject : ctx.projects.get(p))),
    ...f.tags.map((id) => `+${ctx.tags.find((t) => t.id === id)?.name}`),
  ].join(" · ");
}

// -------------------------------------------------------------- sort and groups

const text = (a: string, b: string) => a.localeCompare(b, undefined, { numeric: true, sensitivity: "base" });

/** What a column sorts by; null goes last both ways. */
function sortKey(t: ITask, field: TableSortField, ctx: TableCtx, me: string): string | number | null {
  switch (field) {
    case "title":
      return t.title;
    case "project":
      return t.project_id ? (ctx.projects.get(t.project_id) ?? null) : null;
    case "priority":
      return PRIORITY_ORDER.indexOf(t.priority);
    case "due": {
      const due = rowDue(t);
      return due ? Date.parse(due) : null;
    }
    case "tags":
      return tagsOfRow(t, ctx.tags)[0]?.name ?? null;
    case "assignee":
      return assigneeName(t, me);
    case "subtasks": {
      const s = subtaskCount(t);
      return s ? s.done / s.total : null;
    }
    case "repeat":
      return repeatCell(t, "");
  }
}

/** A row and the task that decides its place: its own, or how it was before an edit that is still being made. */
export interface Row {
  task: ITask;
  place: ITask;
}

export function sortRows(rows: readonly Row[], sort: TableView["sort"], ctx: TableCtx, me: string): Row[] {
  if (!sort) return [...rows];
  const sign = sort.dir === "asc" ? 1 : -1;
  return rows
    .map((r, i) => ({ r, i, k: sortKey(r.place, sort.field, ctx, me) }))
    .sort((a, b) => {
      if (a.k === null || b.k === null) return a.k === b.k ? a.i - b.i : a.k === null ? 1 : -1;
      const c = typeof a.k === "string" && typeof b.k === "string" ? text(a.k, b.k) : Number(a.k) - Number(b.k);
      return c * sign || a.i - b.i;
    })
    .map((x) => x.r);
}

export const DUE_GROUPS = ["overdue", "today", "week", "later", "none"] as const;
const DUE_GROUP_LABELS = { ...DUE_LABELS, later: "Later" };

export function dueGroup(t: ITask, ctx: Pick<TableCtx, "now" | "tz">): (typeof DUE_GROUPS)[number] {
  const buckets: TableDue[] = ["none", "overdue", "today", "week"];
  return buckets.find((b) => inDueBucket(forDue(t), b, ctx)) ?? (rowDue(t) && dayOffset(rowDue(t)!, ctx.now, ctx.tz) < 0 ? "overdue" : "later");
}

export interface Group {
  key: string;
  /** Null for a table that isn't grouped. */
  label: string | null;
  rows: Row[];
}

/** The rows in their groups; an empty group isn't drawn. Starred open tasks are on top of each. */
export function groupRows(rows: readonly Row[], group: TableGroup, ctx: TableCtx): Group[] {
  const keys: [string, string | null][] =
    group === "project"
      ? [...ctx.projects, [NO_PROJECT, TABLE_COPY.noProject]]
      : group === "priority"
        ? PRIORITY_ORDER.map((p) => [p, p])
        : group === "due"
          ? DUE_GROUPS.map((d) => [d, DUE_GROUP_LABELS[d]])
          : [["", null]];
  const keyOf = (t: ITask) =>
    group === "project" ? (t.project_id && ctx.projects.has(t.project_id) ? t.project_id : NO_PROJECT) : group === "priority" ? t.priority : group === "due" ? dueGroup(t, ctx) : "";
  const by = new Map<string, Row[]>();
  for (const r of rows) {
    const k = keyOf(r.place);
    const list = by.get(k);
    if (list) list.push(r);
    else by.set(k, [r]);
  }
  return keys.flatMap(([key, label]) => {
    const mine = by.get(key);
    if (!mine) return [];
    const pinned = pinStarred(mine.map((r) => ({ r, task_id: r.task.task_id, starred: !!r.place.starred && isOpenRow(r.place) })));
    return [{ key, label, rows: pinned.map((p) => p.r) }];
  });
}

// ---------------------------------------------------------------- drawn lines

export type Line =
  | { kind: "group"; key: string; label: string; count: number }
  | { kind: "task"; key: string; row: Row; group: string }
  | { kind: "add"; key: string; group: string | null };

export const ADD_ROW = "add";
export const addRowOf = (group: string) => `${ADD_ROW}:${group}`;
export const isAddRow = (key: string) => key === ADD_ROW || key.startsWith(`${ADD_ROW}:`);

/** Every line of the table, top to bottom. `addIn`: the group a task is being typed into, besides the last row. */
export function linesOf(groups: readonly Group[], o: { canAdd: boolean; addIn: string | null }): Line[] {
  const lines: Line[] = [];
  for (const g of groups) {
    if (g.label !== null) lines.push({ kind: "group", key: `group:${g.key}`, label: g.label, count: g.rows.length });
    for (const row of g.rows) lines.push({ kind: "task", key: row.task.task_id, row, group: g.key });
    if (o.canAdd && o.addIn === g.key && g.label !== null) lines.push({ kind: "add", key: addRowOf(g.key), group: g.key });
  }
  if (o.canAdd) lines.push({ kind: "add", key: ADD_ROW, group: null });
  return lines;
}

/** The lines to draw for a scroll position, a few more each way. */
export function drawnRange(top: number, height: number, rowHeight: number, count: number, extra = 8): { from: number; to: number } {
  const from = Math.max(0, Math.floor(top / rowHeight) - extra);
  return { from: Math.min(from, count), to: Math.min(count, Math.ceil((top + height) / rowHeight) + extra) };
}

/** The group whose heading has scrolled away above `index`. */
export function groupAt(lines: readonly Line[], index: number): Extract<Line, { kind: "group" }> | null {
  for (let i = Math.min(index, lines.length - 1); i >= 0; i--) {
    const l = lines[i];
    if (l.kind === "group") return l;
  }
  return null;
}

/** "48 of 200": the last task in sight and all of them. */
export function scrollCount(lines: readonly Line[], lastIndex: number): { at: number; of: number } {
  let at = 0;
  let of = 0;
  lines.forEach((l, i) => {
    if (l.kind !== "task") return;
    of += 1;
    if (i <= lastIndex) at += 1;
  });
  return { at, of };
}

// ------------------------------------------------------------------- keyboard

export const HEAD_ROW = "head";
export interface CellPos {
  row: string;
  col: TableColumn;
}

/** Where a key takes the ring; null when it is no moving key. The ring stays inside the table. */
export function moveCell(
  pos: CellPos,
  e: { key: string; ctrlKey?: boolean; metaKey?: boolean },
  grid: { rows: readonly string[]; cols: readonly TableColumn[]; page: number }
): CellPos | null {
  const r = Math.max(0, grid.rows.indexOf(pos.row));
  const c = Math.max(0, grid.cols.indexOf(pos.col));
  const far = !!(e.ctrlKey || e.metaKey);
  const row = (i: number) => grid.rows[Math.min(grid.rows.length - 1, Math.max(0, i))];
  const col = (i: number) => grid.cols[Math.min(grid.cols.length - 1, Math.max(0, i))];
  switch (e.key) {
    case "ArrowUp":
      return { ...pos, row: row(far ? 0 : r - 1) };
    case "ArrowDown":
      return { ...pos, row: row(far ? grid.rows.length : r + 1) };
    case "PageUp":
      return { ...pos, row: row(r - grid.page) };
    case "PageDown":
      return { ...pos, row: row(r + grid.page) };
    case "ArrowLeft":
      return isAddRow(pos.row) ? pos : { ...pos, col: col(far ? 0 : c - 1) };
    case "ArrowRight":
      return isAddRow(pos.row) ? pos : { ...pos, col: col(far ? grid.cols.length : c + 1) };
    case "Home":
      return { row: far ? row(0) : pos.row, col: col(0) };
    case "End":
      return { row: far ? row(grid.rows.length) : pos.row, col: col(grid.cols.length) };
    default:
      return null;
  }
}

/** Tab after an edit: the next cell, on to the next row at the end of one; null past the table's ends. */
export function tabCell(pos: CellPos, back: boolean, grid: { rows: readonly string[]; cols: readonly TableColumn[] }): CellPos | null {
  const c = grid.cols.indexOf(pos.col) + (back ? -1 : 1);
  if (c >= 0 && c < grid.cols.length) return { ...pos, col: grid.cols[c] };
  const row = grid.rows[grid.rows.indexOf(pos.row) + (back ? -1 : 1)];
  return row && row !== HEAD_ROW ? { row, col: grid.cols[back ? grid.cols.length - 1 : 0] } : null;
}

// --------------------------------------------------------------------- editing

/** `day` at the time the task already had, else the end of that day. */
export function dueOn(day: Date, old?: string | null, time?: { hours: number; minutes: number } | null): string {
  const was = old ? new Date(old) : null;
  const t = time ?? (was && !Number.isNaN(was.getTime()) ? { hours: was.getHours(), minutes: was.getMinutes() } : { hours: 23, minutes: 59 });
  return new Date(day.getFullYear(), day.getMonth(), day.getDate(), t.hours, t.minutes).toISOString();
}

export interface DuePick {
  key: string;
  label: string;
  due: string | null;
}

/** "Today", "Tomorrow · Fri, Jan 1", "Next Monday · Jan 4", "No date". */
export function duePicks(now: Date, old?: string | null): DuePick[] {
  const day = (n: number) => new Date(now.getFullYear(), now.getMonth(), now.getDate() + n);
  const monday = day((8 - now.getDay()) % 7 || 7);
  return [
    { key: "today", label: "Today", due: dueOn(day(0), old) },
    { key: "tomorrow", label: `Tomorrow · ${dayText(day(1), { now })}`, due: dueOn(day(1), old) },
    { key: "monday", label: `Next Monday · ${dayText(monday, { now }, false)}`, due: dueOn(monday, old) },
    { key: "none", label: "No date", due: null },
  ];
}

/** "fri", "jan 12", "+3d", "tomorrow 5pm", "none"; undefined when it is no date. */
export function readDue(raw: string, now: Date, old?: string | null): string | null | undefined {
  const s = raw.trim().toLowerCase();
  if (!s) return undefined;
  if (/^(none|no date|clear)$/.test(s)) return null;
  const plus = /^\+\s*(\d{1,3})\s*(d|days?|w|wks?|weeks?)?$/.exec(s);
  if (plus) {
    const n = Number(plus[1]) * (plus[2]?.startsWith("w") ? 7 : 1);
    return dueOn(new Date(now.getFullYear(), now.getMonth(), now.getDate() + n), old);
  }
  const p = parseQuickAdd(raw, { now });
  return p.due && !p.title ? dueOn(p.due.day, old, p.due.time) : undefined;
}

/** What a task typed under a group, or into a filtered table, starts with. */
export function addDefaults(view: TableView, group: string | null, o: { projectId: string | null; now: Date }): Partial<CreateTaskDraft> {
  const f = view.filters;
  const by = group === null ? "none" : view.group;
  const project = o.projectId ?? (by === "project" ? group : f.projects.length === 1 ? f.projects[0] : null);
  const priority = (by === "priority" ? group : f.priority.length === 1 ? f.priority[0] : null) as TaskPriority | null;
  const bucket = by === "due" ? group : f.due.length === 1 ? f.due[0] : null;
  const n = o.now;
  const day = (add: number) => dueOn(new Date(n.getFullYear(), n.getMonth(), n.getDate() + add));
  const toSunday = (7 - n.getDay()) % 7;
  const due = bucket === "today" || bucket === "overdue" ? day(0) : bucket === "week" ? day(toSunday) : bucket === "later" ? day(toSunday + 1) : null;
  return {
    ...(project && project !== NO_PROJECT ? { project_id: project } : {}),
    ...(priority ? { priority } : {}),
    ...(due ? { due_date: due } : {}),
  };
}

/** The lines of a paste that would each be a task. */
export const pastedTitles = (raw: string): string[] =>
  raw
    .split(/\r?\n/)
    .map((l) => l.split("\t")[0].replace(/^\s*(?:[-*•]|\d+[.)])\s+/, "").replace(/\s+/g, " ").trim())
    .filter(Boolean);

// ----------------------------------------------------------------------- words

const tasksText = (n: number) => (n === 1 ? "1 task" : `${n} tasks`);
/** "7 tasks · grouped by project". */
export const allSubtitle = (n: number, group: TableGroup) => `${tasksText(n)}${group === "none" ? "" : ` · grouped by ${GROUP_LABELS[group].toLowerCase()}`}`;

/** "Shared with Ana and Sam". */
export function sharedWith(names: readonly string[]): string {
  if (!names.length) return "";
  if (names.length > 3) return `Shared with ${names[0]}, ${names[1]} and ${names.length - 2} others`;
  const last = names[names.length - 1];
  return `Shared with ${names.length > 1 ? `${names.slice(0, -1).join(", ")} and ` : ""}${last}`;
}

export const addTasksText = (n: number) => `Add ${tasksText(n)}?`;
export const selectedText = (n: number) => `${n} selected`;
