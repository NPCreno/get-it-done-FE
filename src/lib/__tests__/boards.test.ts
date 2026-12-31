import { describe, expect, it } from "vitest";
import {
  activeFilterCount,
  boardReadOnly,
  boardView,
  cardDueText,
  DEFAULT_BOARD_FILTERS,
  DEFAULT_FILTER_SET,
  dropSlot,
  filterChips,
  inDueBucket,
  keyboardSlot,
  keyboardSlots,
  landedPosition,
  matchesFilters,
  moveAnnouncement,
  moveInLists,
  openCountText,
  shownText,
  sortCards,
  subtaskText,
  toggleValue,
  withoutChip,
  type BoardTask,
} from "../boards";

const TZ = "Asia/Manila";
// Wednesday 16 Dec 2026, 10:00 in Manila.
const now = new Date("2026-12-16T02:00:00.000Z");
const ctx = { now, tz: TZ, userId: "me" };

const task = (over: Partial<BoardTask> & { task_id: string }): BoardTask => ({
  title: over.task_id,
  status: "Pending",
  priority: "Medium",
  due_date: null,
  assignee_id: null,
  subInstances: [],
  ...over,
});

const at = (iso: string) => new Date(iso).toISOString();

describe("filters", () => {
  const overdue = task({ task_id: "late", due_date: at("2026-12-14T02:00:00Z"), priority: "High" });
  const today = task({ task_id: "today", due_date: at("2026-12-16T09:00:00Z") });
  const sunday = task({ task_id: "sun", due_date: at("2026-12-20T02:00:00Z"), assignee_id: "me" });
  const nextMon = task({ task_id: "mon", due_date: at("2026-12-21T02:00:00Z") });
  const undated = task({ task_id: "none", title: "Write the Spec" });
  const done = task({ task_id: "done", status: "Complete", due_date: at("2026-12-14T02:00:00Z") });

  it("due buckets: overdue by the clock, today, this week through Sunday, no date", () => {
    expect(inDueBucket(overdue, "overdue", ctx)).toBe(true);
    expect(inDueBucket(done, "overdue", ctx)).toBe(false);
    expect(inDueBucket(today, "today", ctx)).toBe(true);
    expect(inDueBucket(sunday, "week", ctx)).toBe(true);
    expect(inDueBucket(nextMon, "week", ctx)).toBe(false);
    expect(inDueBucket(undated, "none", ctx)).toBe(true);
    expect(inDueBucket(today, "none", ctx)).toBe(false);
  });

  it("OR inside a group, AND across groups", () => {
    const f = { ...DEFAULT_FILTER_SET, due: ["overdue", "today"] as const, priority: ["High"] as const };
    const set = { ...f, due: [...f.due], priority: [...f.priority] };
    expect(matchesFilters(overdue, set, ctx)).toBe(true);
    expect(matchesFilters(today, set, ctx)).toBe(false);
  });

  it("status Overdue follows the clock; Me is the assignee; search ignores case", () => {
    expect(matchesFilters(overdue, { ...DEFAULT_FILTER_SET, status: ["Overdue"] }, ctx)).toBe(true);
    expect(matchesFilters(today, { ...DEFAULT_FILTER_SET, status: ["Overdue"] }, ctx)).toBe(false);
    expect(matchesFilters(sunday, { ...DEFAULT_FILTER_SET, assignee: "me" }, ctx)).toBe(true);
    expect(matchesFilters(today, { ...DEFAULT_FILTER_SET, assignee: "me" }, ctx)).toBe(false);
    expect(matchesFilters(undated, { ...DEFAULT_FILTER_SET, q: "  spec " }, ctx)).toBe(true);
  });

  it("chips, count, removing a chip and toggling keep the popover's order", () => {
    const f = { ...DEFAULT_FILTER_SET, status: ["Overdue" as const], due: ["today" as const], assignee: "me" as const, q: "plan" };
    expect(filterChips(f).map((c) => c.label)).toEqual(["Overdue", "Due: Today", "Assigned to me", "“plan”"]);
    expect(activeFilterCount(f)).toBe(4);
    expect(withoutChip(f, { group: "assignee" }).assignee).toBe("anyone");
    expect(withoutChip(f, { group: "due", value: "today" }).due).toEqual([]);
    expect(toggleValue(["Low"], "High", ["High", "Medium", "Low"])).toEqual(["High", "Low"]);
    expect(toggleValue(["High", "Low"], "High", ["High", "Medium", "Low"])).toEqual(["Low"]);
  });

  it("board view: open and completed split, counts and the shown line", () => {
    const tasks = [overdue, today, done, undated];
    const all = boardView(tasks, DEFAULT_BOARD_FILTERS, ctx);
    expect(all.open.map((t) => t.task_id)).toEqual(["late", "today", "none"]);
    expect(all.done.map((t) => t.task_id)).toEqual(["done"]);
    expect(all.filtered).toBe(false);
    const high = boardView(tasks, { filters: { ...DEFAULT_FILTER_SET, priority: ["High"] }, sort: "manual" }, ctx);
    expect(high.open.map((t) => t.task_id)).toEqual(["late"]);
    expect(high.openTotal).toBe(3);
    expect(shownText(high.shown, high.total)).toBe("1 of 4 shown");
    expect(boardView(tasks, DEFAULT_BOARD_FILTERS, ctx, new Map([["done", "Pending" as const]])).open.map((t) => t.task_id)).toContain("done");
  });

  it("a just-ticked card held open still passes the status filter it matched before the tick", () => {
    const pending = { filters: { ...DEFAULT_FILTER_SET, status: ["Pending" as const] }, sort: "manual" as const };
    const ticked = task({ task_id: "tick", status: "Complete" });
    expect(boardView([today, ticked], pending, ctx, new Map([["tick", "Pending" as const]])).open.map((t) => t.task_id)).toEqual([
      "today",
      "tick",
    ]);
    // An overdue card ticked under the Overdue filter stays too, until it settles.
    const overdueOnly = { filters: { ...DEFAULT_FILTER_SET, status: ["Overdue" as const] }, sort: "manual" as const };
    expect(boardView([overdue, done], overdueOnly, ctx, new Map([["done", "Pending" as const]])).open.map((t) => t.task_id)).toEqual([
      "late",
      "done",
    ]);
    // Marked Overdue with no due date: it keeps matching the Overdue status filter while held.
    const flagged = task({ task_id: "flag", status: "Complete", due_date: null });
    const held = new Map([["flag", "Overdue" as const]]);
    expect(boardView([flagged], overdueOnly, ctx, held).open.map((t) => t.task_id)).toEqual(["flag"]);
  });
});

describe("sorting", () => {
  const a = task({ task_id: "a", priority: "Low", due_date: at("2026-12-18T00:00:00Z") });
  const b = task({ task_id: "b", priority: "High" });
  const c = task({ task_id: "c", priority: "High", due_date: at("2026-12-17T00:00:00Z") });
  it("manual keeps the order; due puts no date last; priority is High first with ties in manual order", () => {
    expect(sortCards([a, b, c], "manual").map((t) => t.task_id)).toEqual(["a", "b", "c"]);
    expect(sortCards([a, b, c], "due").map((t) => t.task_id)).toEqual(["c", "a", "b"]);
    expect(sortCards([a, b, c], "priority").map((t) => t.task_id)).toEqual(["b", "c", "a"]);
  });
});

describe("card words", () => {
  it("due words", () => {
    expect(cardDueText(task({ task_id: "x", due_date: at("2026-12-14T02:00:00Z") }), ctx)).toBe("Overdue · Mon");
    expect(cardDueText(task({ task_id: "x", due_date: at("2026-12-16T09:00:00Z") }), ctx)).toBe("Today");
    expect(cardDueText(task({ task_id: "x", due_date: at("2026-12-17T09:00:00Z") }), ctx)).toBe("Tomorrow");
    expect(cardDueText(task({ task_id: "x", due_date: at("2026-12-18T09:00:00Z") }), ctx)).toBe("Fri");
    expect(cardDueText(task({ task_id: "x", due_date: at("2027-01-12T09:00:00Z") }), ctx)).toBe("12 Jan");
    // A weekday name only within this calendar week (through Sunday): next Monday gets its date.
    expect(cardDueText(task({ task_id: "x", due_date: at("2026-12-20T09:00:00Z") }), ctx)).toBe("Sun");
    expect(cardDueText(task({ task_id: "x", due_date: at("2026-12-21T09:00:00Z") }), ctx)).toBe("21 Dec");
    expect(cardDueText(task({ task_id: "x" }), ctx)).toBeNull();
  });
  it("subtasks", () => {
    expect(subtaskText(task({ task_id: "x" }))).toBeNull();
    expect(subtaskText(task({ task_id: "x", subInstances: [{ status: "Complete" }, { status: "Pending" }] }))).toBe("1/2");
  });
});

describe("moving", () => {
  it("archived boards are read-only; active and finished ones aren't", () => {
    expect(boardReadOnly("archived")).toBe(true);
    expect(boardReadOnly("active")).toBe(false);
    expect(boardReadOnly("finished")).toBe(false);
  });

  const order = [{ task_id: "a" }, { task_id: "b" }, { task_id: "c" }];
  it("keyboard slots", () => {
    expect(keyboardSlot(order, "b", "up")).toEqual({ afterId: "a" });
    expect(keyboardSlot(order, "b", "down")).toEqual({ beforeId: "c" });
    expect(keyboardSlot(order, "a", "up")).toBeNull();
    expect(keyboardSlot(order, "c", "down")).toBeNull();
    const all = keyboardSlots(order);
    for (const { task_id } of order) {
      expect(all.get(task_id)).toEqual({ up: keyboardSlot(order, task_id, "up"), down: keyboardSlot(order, task_id, "down") });
    }
  });

  it("drop slots and the landed position agree", () => {
    expect(dropSlot([], 0)).toEqual({});
    expect(dropSlot(order, 0)).toEqual({ afterId: "a" });
    expect(dropSlot(order, 2)).toEqual({ beforeId: "b" });
    expect(dropSlot(order, 9)).toEqual({ beforeId: "c" });
    expect(landedPosition(order, {})).toBe(1);
    expect(landedPosition(order, { afterId: "a" })).toBe(1);
    expect(landedPosition(order, { beforeId: "b" })).toBe(3);
    expect(moveAnnouncement("Website", 3)).toBe("Moved to Website, position 3");
  });

  it("drag and keyboard give the same order", () => {
    const list = [...order];
    const byKey = moveInLists(list, list, { task_id: "c" }, keyboardSlot(order, "c", "up")!);
    const withoutC = list.filter((t) => t.task_id !== "c");
    const byDrag = moveInLists(list, list, { task_id: "c" }, dropSlot(withoutC, 1));
    expect(byKey.to.map((t) => t.task_id)).toEqual(["a", "c", "b"]);
    expect(byDrag.to).toEqual(byKey.to);
  });

  it("another board: leaves one list, lands first by default", () => {
    const other = [{ task_id: "x" }];
    const r = moveInLists(order, other, { task_id: "b" }, {});
    expect(r.from.map((t) => t.task_id)).toEqual(["a", "c"]);
    expect(r.to.map((t) => t.task_id)).toEqual(["b", "x"]);
  });
});

describe("FEAT-26 the tag filter", () => {
  it("joins the other filters, and a column says 1 of 3 open", () => {
    const cards = [task({ task_id: "a", tags: ["e"], priority: "High" }), task({ task_id: "b", tags: ["e", "h"] }), task({ task_id: "c" })];
    const ids = (tags: string[], match: "all" | "any", saved = DEFAULT_BOARD_FILTERS) =>
      boardView(cards, saved, ctx, new Map(), { tags, match }).open.map((t) => t.task_id);
    expect(ids(["e", "h"], "all")).toEqual(["b"]);
    expect(ids(["e", "h"], "any")).toEqual(["a", "b"]);
    expect(ids(["e"], "all", { filters: { ...DEFAULT_FILTER_SET, priority: ["High"] }, sort: "manual" })).toEqual(["a"]);
    const v = boardView(cards, DEFAULT_BOARD_FILTERS, ctx, new Map(), { tags: ["h"], match: "all" });
    expect([v.filtered, v.openTotal, openCountText(v.openTotal, v.open.length)]).toEqual([true, 3, "1 of 3 open"]);
    expect(openCountText(3)).toBe("3 open");
  });
});
