import { describe, expect, it } from "vitest";
import type { ITask } from "@/app/interface/ITask";
import type { TableView } from "@/app/contracts/responses";
import {
  ADD_ROW,
  ALL_TABLE,
  FROZEN,
  GUTTER,
  HEAD_ROW,
  NO_PROJECT,
  addDefaults,
  addRowOf,
  allSubtitle,
  clampWidth,
  dayText,
  defaultView,
  drawnColumns,
  drawnRange,
  dueGroup,
  duePicks,
  dueText,
  filterCount,
  filterWordsOf,
  fullColumns,
  fullView,
  groupAt,
  groupRows,
  isAddRow,
  isOpenRow,
  linesOf,
  liveFilters,
  moveCell,
  nextSort,
  oneRowPerSeries,
  passesFilters,
  pastedTitles,
  projectTable,
  readDue,
  rowDue,
  scrollCount,
  sharedWith,
  sortRows,
  subtaskCount,
  tabCell,
  withHidden,
  withMoved,
  withWidth,
  type TableCtx,
} from "../tableView";
import { projectHref, projectViewOf } from "../projectView";

// A Thursday, in local time: these rules read the clock of the device.
const now = new Date(2026, 11, 31, 10, 0);
const day = (n: number, h = 23, m = 59) => new Date(2026, 11, 31 + n, h, m).toISOString();
const TAG = { id: "t1", name: "errand", color: "orange" } as unknown as TableCtx["tags"][number];
const ctx: TableCtx = { now, tags: [TAG], projects: new Map([["p1", "Home"], ["p2", "Launch"]]) };
const task = (task_id: string, p: Partial<ITask> = {}): ITask =>
  ({ task_id, title: task_id, priority: "Medium", status: "Pending", due_date: null, project_id: "p1", user_id: "me", starred: false, tags: [], ...p }) as unknown as ITask;
const rows = (...t: ITask[]) => t.map((x) => ({ task: x, place: x }));
const ids = (r: { task: ITask }[]) => r.map((x) => x.task.task_id).join("");
const view = (p: Partial<TableView> = {}): TableView => ({ ...defaultView(ALL_TABLE), ...p });
const filters = (p: Partial<TableView["filters"]>) => ({ ...defaultView(ALL_TABLE).filters, ...p });

describe("FEAT-27 columns", () => {
  it("a saved list keeps its order; what it misses goes back where it belongs, the frozen ones first", () => {
    const cols = fullColumns([
      { id: "tags", width: 200, hidden: false },
      { id: "priority", width: null, hidden: true },
      { id: "title", width: 300, hidden: true },
    ]);
    expect(cols.map((c) => c.id).slice(0, 3)).toEqual([...FROZEN]);
    expect(cols).toHaveLength(14);
    expect(new Set(cols.map((c) => c.id)).size).toBe(14);
    // FEAT-29: a view saved before the column existed doesn't get it on screen.
    expect(cols.find((c) => c.id === "comments")?.hidden).toBe(true);
    // FEAT-30: a view saved before the column existed doesn't get it on screen.
    expect(cols.find((c) => c.id === "description")?.hidden).toBe(true);
    expect(cols.findIndex((c) => c.id === "tags")).toBeLessThan(cols.findIndex((c) => c.id === "priority"));
    expect(cols.find((c) => c.id === "title")).toEqual({ id: "title", width: 300, hidden: false });
    expect(cols.find((c) => c.id === "priority")?.hidden).toBe(true);
  });

  it("Project only for all projects, Assignee only where one is shared, no Done and Star on a phone", () => {
    const at = (all: boolean, shared: boolean, phone = false) => drawnColumns(view(), { all, shared, phone, room: 0 }).map((c) => c.id);
    expect(at(true, false)).toContain("project");
    expect(at(true, false)).not.toContain("assignee");
    expect(at(false, true)).toContain("assignee");
    expect(at(false, true)).not.toContain("project");
    expect(at(true, true, true).slice(0, 2)).toEqual(["title", "project"]);
  });

  it("the title fills the room until it has a width of its own", () => {
    const width = (v: TableView, room: number) => {
      const cols = drawnColumns(v, { all: false, shared: false, phone: false, room });
      return { title: cols.find((c) => c.id === "title")!.width, sum: cols.reduce((n, c) => n + c.width, GUTTER) };
    };
    expect(width(view(), 1400).sum).toBe(1400);
    expect(width(view(), 300).title).toBe(240);
    expect(width(withWidth(view(), "title", 320), 1400).title).toBe(320);
  });

  it("resizing has limits, the needed ones can't be hidden, the frozen ones can't move", () => {
    expect(clampWidth(1)).toBeGreaterThan(20);
    expect(clampWidth(99_999)).toBeLessThan(2000);
    expect(withHidden(view(), "title", true).columns.find((c) => c.id === "title")?.hidden).toBe(false);
    expect(withHidden(view(), "tags", true).columns.find((c) => c.id === "tags")?.hidden).toBe(true);
    expect(withMoved(view(), "tags", "title")).toEqual(view());
    const moved = withMoved(view(), "repeat", "project").columns.map((c) => c.id);
    expect(moved.slice(3, 5)).toEqual(["repeat", "project"]);
  });

  it("a saved view is completed, an unsaved table starts with its defaults", () => {
    expect(fullView(undefined, ALL_TABLE).group).toBe("project");
    expect(fullView(undefined, projectTable("p1")).group).toBe("none");
    expect(fullView({ ...view(), columns: [] }, ALL_TABLE).columns).toHaveLength(14);
    expect(defaultView(ALL_TABLE).columns.filter((c) => c.hidden).map((c) => c.id)).toEqual(["comments", "description", "files", "after"]);
    expect(withHidden(view(), "comments", false).columns.find((c) => c.id === "comments")?.hidden).toBe(false);
  });
});

describe("FEAT-27 cells", () => {
  it("due: today, a day, overdue, none; the year only when it is needed", () => {
    expect(dueText(task("a", { due_date: day(0) }), ctx)).toEqual({ late: false, text: "Today" });
    expect(dueText(task("a", { due_date: day(4) }), ctx)).toEqual({ late: false, text: "Mon, Jan 4" });
    expect(dueText(task("a", { due_date: day(-2) }), ctx)).toEqual({ late: true, text: "Dec 29" });
    expect(dueText(task("a", { due_date: day(-2), status: "Complete" }), ctx).late).toBe(false);
    expect(dueText(task("a"), ctx).text).toBe("No date");
    expect(dayText(day(400), ctx)).toContain(", 2028");
  });

  it("a repeating task ticked today stays open and shows its next day", () => {
    const t = task("a", { status: "Complete", due_date: day(0), repeat: { template_id: "x", next_date: "2027-01-02", due_today: true } as unknown as ITask["repeat"] });
    expect(rowDue(t)).toBe(day(2));
    expect(isOpenRow(t)).toBe(true);
  });

  it("no subtasks, no count", () => {
    expect(subtaskCount(task("a"))).toBeNull();
  });

  it("one row for each repeat without a project: the next open copy", () => {
    const list = [
      task("a", { template_id: "x", due_date: day(-1), status: "Complete" }),
      task("b", { template_id: "x", due_date: day(0) }),
      task("c", { template_id: "x", due_date: day(1) }),
      task("d"),
    ];
    expect(oneRowPerSeries(list).map((t) => t.task_id)).toEqual(["b", "d"]);
  });
});

describe("FEAT-27 filter, sort and group", () => {
  it("filters: status, priority, due, project and none", () => {
    const pass = (t: ITask, p: Partial<TableView["filters"]>) => passesFilters(t, filters(p), ctx);
    const done = task("a", { status: "Complete" });
    expect([pass(done, {}), pass(done, { status: "done" }), pass(done, { status: "all" })]).toEqual([false, true, true]);
    expect(pass(task("a", { priority: "Low" }), { priority: ["High"] })).toBe(false);
    expect(pass(task("a", { due_date: day(-1) }), { due: ["overdue"] })).toBe(true);
    expect(pass(task("a", { project_id: null }), { projects: [NO_PROJECT] })).toBe(true);
    expect(pass(task("a"), { projects: [NO_PROJECT] })).toBe(false);
  });

  it("a deleted tag or project no longer filters; the words and the number follow", () => {
    const f = liveFilters(filters({ projects: ["p1", "gone", NO_PROJECT], tags: ["t1", "gone"], priority: ["High"] }), ctx, true);
    expect(f.projects).toEqual(["p1", NO_PROJECT]);
    expect(f.tags).toEqual(["t1"]);
    expect(filterCount(f)).toBe(4);
    expect(filterWordsOf(f, ctx)).toBe("Open · High · Home · No project · +errand");
    expect(liveFilters(f, ctx, false).projects).toEqual([]);
    expect(filterCount(filters({}))).toBe(0);
  });

  it("a header click: up, down, off", () => {
    const one = nextSort(null, "due");
    const two = nextSort(one, "due");
    expect([one?.dir, two?.dir, nextSort(two, "due")]).toEqual(["asc", "desc", null]);
    expect(nextSort(two, "title")).toEqual({ field: "title", dir: "asc" });
  });

  it("sorting: High first, empty cells last both ways, the manual order between equals", () => {
    const r = rows(task("a", { priority: "Low" }), task("b", { priority: "High" }), task("c", { priority: "High", due_date: day(1) }));
    expect(ids(sortRows(r, { field: "priority", dir: "asc" }, ctx, "me"))).toBe("bca");
    expect(ids(sortRows(r, { field: "due", dir: "asc" }, ctx, "me"))).toBe("cab");
    expect(ids(sortRows(r, { field: "due", dir: "desc" }, ctx, "me"))).toBe("cab");
    expect(ids(sortRows(r, null, ctx, "me"))).toBe("abc");
  });

  it("a row being edited is sorted by how it was", () => {
    const [a, b] = rows(task("a", { title: "a" }), task("b", { title: "b" }));
    expect(ids(sortRows([{ ...a, task: { ...a.task, title: "z" } }, b], { field: "title", dir: "asc" }, ctx, "me"))).toBe("ab");
  });

  it("groups come in the page's order without the empty ones; starred open tasks are on top", () => {
    const g = groupRows(rows(task("a", { project_id: null }), task("b", { project_id: "p2" }), task("c", { project_id: "p2", starred: true }), task("d", { project_id: "p2", starred: true, status: "Complete" })), "project", ctx);
    expect(g.map((x) => [x.label, ids(x.rows)])).toEqual([["Launch", "cbd"], ["No project", "a"]]);
  });

  it("due groups cover every task once", () => {
    expect([-1, 0, 1, 40].map((n) => dueGroup(task("a", { due_date: day(n) }), ctx))).toEqual(["overdue", "today", "week", "later"]);
    expect(dueGroup(task("a"), ctx)).toBe("none");
    expect(dueGroup(task("a", { due_date: day(-3), status: "Complete" }), ctx)).toBe("overdue");
  });
});

describe("FEAT-27 lines and keys", () => {
  const groups = groupRows(rows(task("a"), task("b"), task("c", { project_id: "p2" })), "project", ctx);
  const lines = linesOf(groups, { canAdd: true, addIn: "p1" });

  it("headings, rows, a place to type inside the group and one at the end", () => {
    expect(lines.map((l) => l.key)).toEqual(["group:p1", "a", "b", addRowOf("p1"), "group:p2", "c", ADD_ROW]);
    expect(linesOf(groups, { canAdd: false, addIn: null }).at(-1)?.key).toBe("c");
    expect([isAddRow(ADD_ROW), isAddRow(addRowOf("x")), isAddRow("a")]).toEqual([true, true, false]);
  });

  it("only the rows in sight and a few around them; the heading above; how far one is", () => {
    expect(drawnRange(3600, 360, 36, 1000, 8)).toEqual({ from: 92, to: 118 });
    expect(drawnRange(0, 360, 36, 5)).toEqual({ from: 0, to: 5 });
    expect(groupAt(lines, 3)?.label).toBe("Home");
    expect(groupAt(lines, 5)?.label).toBe("Launch");
    expect(scrollCount(lines, 2)).toEqual({ at: 2, of: 3 });
  });

  const grid = { rows: [HEAD_ROW, "a", "b", ADD_ROW], cols: ["done", "title", "due"] as const, page: 2 };
  const go = (row: string, col: "done" | "title" | "due", key: string, ctrlKey = false) => moveCell({ row, col }, { key, ctrlKey }, { ...grid, cols: [...grid.cols] });

  it("arrows, Home, End and the page keys stay inside the table", () => {
    expect(go("a", "title", "ArrowUp")).toEqual({ row: HEAD_ROW, col: "title" });
    expect(go(HEAD_ROW, "title", "ArrowUp")?.row).toBe(HEAD_ROW);
    expect(go("a", "due", "ArrowRight")?.col).toBe("due");
    expect(go("a", "due", "Home")).toEqual({ row: "a", col: "done" });
    expect(go("a", "done", "End", true)).toEqual({ row: ADD_ROW, col: "due" });
    expect(go("a", "done", "PageDown")?.row).toBe(ADD_ROW);
    expect(go(ADD_ROW, "title", "ArrowLeft")?.col).toBe("title");
    expect(go("a", "title", "x")).toBeNull();
  });

  it("Tab goes on to the next row, and out at the ends", () => {
    const g = { rows: grid.rows, cols: [...grid.cols] };
    expect(tabCell({ row: "a", col: "due" }, false, g)).toEqual({ row: "b", col: "done" });
    expect(tabCell({ row: "b", col: "done" }, true, g)).toEqual({ row: "a", col: "due" });
    expect(tabCell({ row: "a", col: "done" }, true, g)).toBeNull();
    expect(tabCell({ row: ADD_ROW, col: "due" }, false, g)).toBeNull();
  });
});

describe("FEAT-27 typing", () => {
  it("dates in words, a number of days, none; anything else is no date", () => {
    expect(readDue("tomorrow", now)).toBe(day(1));
    expect(readDue("+3d", now)).toBe(day(3));
    expect(readDue("+2w", now)).toBe(day(14));
    expect(readDue("none", now)).toBeNull();
    expect(readDue("banana", now)).toBeUndefined();
    expect(readDue("", now)).toBeUndefined();
    // The time it had stays.
    expect(readDue("+1", now, day(0, 9, 30))).toBe(day(1, 9, 30));
  });

  it("the quick picks: next Monday is never today", () => {
    expect(duePicks(now).map((p) => p.due)).toEqual([day(0), day(1), day(4), null]);
    expect(duePicks(new Date(2027, 0, 4, 9))[2].due).toBe(new Date(2027, 0, 11, 23, 59).toISOString());
  });

  it("a new task fits the group it is typed in, or the filter", () => {
    const o = { projectId: null, now };
    expect(addDefaults(view({ group: "project" }), "p2", o)).toEqual({ project_id: "p2" });
    expect(addDefaults(view({ group: "project" }), NO_PROJECT, o)).toEqual({});
    expect(addDefaults(view({ group: "priority" }), "High", { ...o, projectId: "p1" })).toEqual({ project_id: "p1", priority: "High" });
    expect(addDefaults(view({ group: "due" }), "today", o)).toEqual({ due_date: day(0) });
    expect(addDefaults(view({ filters: filters({ projects: ["p1"], priority: ["Low"] }) }), null, o)).toEqual({ project_id: "p1", priority: "Low" });
  });

  it.each(["today", "week", "later"] as const)("a task typed under %s lands in that group", (g) => {
    for (const from of [now, new Date(2027, 0, 3, 9), new Date(2027, 0, 4, 9)]) {
      const made = addDefaults(view({ group: "due" }), g, { projectId: null, now: from });
      const got = dueGroup(task("a", { due_date: made.due_date as string }), { now: from });
      // On a Sunday nothing is left of the week but today.
      expect(got === g || (g === "week" && got === "today")).toBe(true);
    }
  });

  it("pasted lines lose their bullets, further cells and blank lines", () => {
    expect(pastedTitles("- One\r\n\n2. Two\tHigh\n  Three  four ")).toEqual(["One", "Two", "Three four"]);
  });
});

describe("FEAT-27 words and addresses", () => {
  it("the line under the heading", () => {
    expect(allSubtitle(1, "none")).toBe("1 task");
    expect(allSubtitle(7, "project")).toBe("7 tasks · grouped by project");
    expect(sharedWith([])).toBe("");
    expect(sharedWith(["Ana"])).toBe("Shared with Ana");
    expect(sharedWith(["Ana", "Sam", "Lee"])).toBe("Shared with Ana, Sam and Lee");
    expect(sharedWith(["Ana", "Sam", "Lee", "Kim"])).toBe("Shared with Ana, Sam and 2 others");
  });

  it("the address wins over the last view", () => {
    expect(projectViewOf("list", "table")).toBe("list");
    expect(projectViewOf(null, "table")).toBe("table");
    expect(projectViewOf("boards", "list")).toBe("list");
    expect(projectHref("a/b", "table")).toBe("/projects/a%2Fb?view=table");
  });
});
