import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { ITask } from "@/app/interface/ITask";
import type { LinkSummary } from "@/app/contracts/linkRows";
import type { RepeatInfo } from "@/app/contracts/responses";
import { formatRule, parseRule } from "../repeatRule";
import {
  DEFAULT_VIEW, barName, columnWidth, datesOf, dayLabel, dayOf, dayOfKey, homeDay, isOldDone, isPoint, keyOf, laterDays, lateBy, mondayOf, pulled, rangeOf,
  readTimelineView, rowsOf, sameSpan, shiftedRule, spanOf, spanText, spokenSpan, startsTooEarly, tipText, titleSide, weekdayOf, writeTimelineView,
} from "../timeline";

const day = (d: number, h = 17) => new Date(2026, 0, d, h).toISOString();
const D = (d: number) => dayOf(new Date(2026, 0, d));
const today = D(7); // Wednesday Jan 7, 2026
const task = (over: Partial<ITask> = {}): ITask =>
  ({ task_id: "t", title: "Draft launch post", status: "Pending", priority: "Low", due_date: day(8), start_date: null, ...over }) as ITask;

describe("days", () => {
  it("weekdays, weeks and keys", () => {
    expect([weekdayOf(D(5)), weekdayOf(D(11)), mondayOf(D(11))]).toEqual([0, 6, D(5)]);
    expect(keyOf(D(5))).toBe("2026-01-05");
    expect(dayOfKey("2026-01-05")).toBe(D(5));
    expect(dayLabel(D(5))).toBe("Mon Jan 5");
  });
  it("every day of a year is one day after the last, clock changes included", () => {
    for (let i = 0; i < 366; i++) expect(dayOf(new Date(2026, 0, 1 + i))).toBe(D(1) + i);
  });
});

describe("spans", () => {
  it("due only is a point; a start makes a bar; no due date is nothing", () => {
    expect(spanOf(task())).toEqual({ from: D(8), to: D(8) });
    expect(spanOf(task({ start_date: day(5, 0) }))).toEqual({ from: D(5), to: D(8) });
    expect(spanOf(task({ due_date: null }))).toBeNull();
    // A start past the due date can't be drawn backwards.
    expect(spanOf(task({ start_date: day(20, 0) }))).toEqual({ from: D(8), to: D(8) });
  });
  it("what is saved keeps the time of day, and one day has no start", () => {
    expect(datesOf({ from: D(6), to: D(9) }, day(8))).toEqual({ start_date: day(6, 0), due_date: day(9) });
    expect(datesOf({ from: D(9), to: D(9) }, day(8))).toEqual({ start_date: null, due_date: day(9) });
    expect(new Date(datesOf({ from: D(9), to: D(9) }).due_date).getHours()).toBe(23);
  });
  it("the middle keeps the length; an end stops at the other one", () => {
    const s = { from: D(5), to: D(8) };
    expect(pulled(s, "move", 2)).toEqual({ from: D(7), to: D(10) });
    expect(pulled(s, "start", -2)).toEqual({ from: D(3), to: D(8) });
    expect(pulled(s, "start", 9)).toEqual({ from: D(8), to: D(8) });
    expect(pulled(s, "due", -9)).toEqual({ from: D(5), to: D(5) });
    expect(sameSpan(pulled(s, "move", 0), s)).toBe(true);
  });
});

describe("words", () => {
  const s = { from: D(8), to: D(11) };
  it("the tip while it moves", () => {
    expect(tipText(s, "start")).toBe("Starts Thu 8 · 4 days");
    expect(tipText({ from: D(6), to: D(10) }, "move")).toBe("Tue 6 → Sat 10");
    expect(tipText(s, "due")).toBe("Due Sun 11 · 4 days");
    expect(tipText({ from: D(8), to: D(8) }, "start")).toBe("Due Thu 8, no start");
  });
  it("across months it names them", () => {
    expect(spanText({ from: D(30), to: D(33) })).toBe("Fri Jan 30 – Mon Feb 2");
    expect(spanText({ from: D(8), to: D(8) })).toBe("Thu Jan 8");
  });
  it("a bar for a screen reader", () => {
    expect(barName(task(), { from: D(5), to: D(9) }, today)).toBe("Draft launch post, To do, starts Mon Jan 5, due Fri Jan 9");
    expect(barName(task(), { from: D(11), to: D(11) }, today)).toBe("Draft launch post, To do, due Sun Jan 11, no start");
    expect(barName(task(), { from: D(5), to: D(6) }, today, true)).toBe("Draft launch post, To do, starts Mon Jan 5, due Tue Jan 6, overdue, read only");
    expect(barName(task({ status: "Complete" }), { from: D(5), to: D(6) }, today)).not.toContain("overdue");
    expect(spokenSpan("Write FAQ", { from: D(5), to: D(10) })).toBe("Write FAQ, starts Monday Jan 5, due Saturday Jan 10.");
    expect(spokenSpan("Write FAQ", null)).toBe("Write FAQ, no date.");
  });
  it("late is counted in whole days, and never for a done task", () => {
    expect([lateBy(task({ due_date: day(6) }), today), lateBy(task({ due_date: day(7, 1) }), today), lateBy(task({ due_date: day(1), status: "Complete" }), today)]).toEqual([1, 0, 0]);
  });
});

describe("links", () => {
  const links = { after: [{ id: "l", task_id: "a", title: "Draft", due_date: day(8), project_id: "p", project_title: null, done: false, trashed: false }], before: [], ready_at: null } as LinkSummary;
  const at = (from: number, due: number | null = null) => startsTooEarly(task({ links }), { from: D(from), to: D(12) }, () => due);
  it("says the unfinished task it starts before", () => {
    expect(at(6)).toEqual({ title: "Draft", due: D(8) });
    expect(at(8)).toBeNull();
    // The row on the page knows the newer date.
    expect(at(8, D(10))).toEqual({ title: "Draft", due: D(10) });
    const done = { ...links, after: [{ ...links.after[0], done: true }] };
    expect(startsTooEarly(task({ links: done }), { from: D(1), to: D(2) }, () => null)).toBeNull();
  });
});

describe("repeats", () => {
  const info = (rrule: string, over: Partial<RepeatInfo> = {}) => ({ rrule, occurrence_date: "2026-01-08", done_today: false, progress: null, ...over }) as RepeatInfo;
  it("later days up to the last one shown, and no more than a rule has left", () => {
    expect(laterDays(info("FREQ=WEEKLY;BYDAY=MO,TH"), D(20))).toEqual([D(12), D(15), D(19)]);
    expect(laterDays(info("FREQ=DAILY;COUNT=5", { progress: { done: 2, total: 5 } }), D(20))).toEqual([D(9), D(10)]);
    expect(laterDays(info("nonsense"), D(20))).toEqual([]);
  });
  it("all coming: the rule moves with the day, or can't", () => {
    const moved = (rule: string, by: number) => {
      const r = shiftedRule(parseRule(rule)!, D(8), by);
      return r && formatRule(r);
    };
    expect(moved("FREQ=WEEKLY;BYDAY=MO,TH", 1)).toBe("FREQ=WEEKLY;BYDAY=TU,FR");
    expect(moved("FREQ=WEEKLY;BYDAY=SU", 1)).toBe("FREQ=WEEKLY;BYDAY=MO");
    expect(moved("FREQ=MONTHLY;BYMONTHDAY=8", 2)).toBe("FREQ=MONTHLY;BYMONTHDAY=10");
    expect(moved("FREQ=MONTHLY;BYDAY=2TH", 1)).toBeNull();
    expect(moved("FREQ=DAILY", -1)).toBe("FREQ=DAILY");
  });
});

describe("the view", () => {
  it("opens on this week, or this month", () => {
    expect([homeDay("weeks", today), homeDay("months", today)]).toEqual([D(5), D(1)]);
    expect(columnWidth("weeks", 1050, false)).toBe(50);
    expect(columnWidth("weeks", 364, true)).toBe(52);
    expect(columnWidth("weeks", 300, false)).toBe(32);
  });
  it("whole weeks around every task, never without end", () => {
    const r = rangeOf([{ from: D(-100), to: D(9) }, { from: D(5000), to: D(5000) }], today);
    expect([weekdayOf(r.from), weekdayOf(r.to)]).toEqual([0, 6]);
    expect(r.from).toBeLessThanOrEqual(D(-100));
    expect(r.to).toBeLessThan(today + 1200);
  });
  it("in Months short tasks are points", () => {
    expect([isPoint({ from: 1, to: 2 }, "months"), isPoint({ from: 1, to: 3 }, "months"), isPoint({ from: 1, to: 2 }, "weeks")]).toEqual([true, false, false]);
  });
  it("a title goes inside, after, or before near the edge", () => {
    const view = { left: 0, right: 500 };
    expect(titleSide({ left: 10, width: 200 }, 100, view, 40)).toBe("in");
    expect(titleSide({ left: 10, width: 50 }, 100, view, 40)).toBe("after");
    expect(titleSide({ left: 440, width: 50 }, 100, view, 40)).toBe("before");
    expect(titleSide({ left: 40, width: 50 }, 480, view, 40)).toBe("after");
  });
  const kept = new Map<string, string>();
  beforeEach(() => vi.stubGlobal("window", { localStorage: { getItem: (k: string) => kept.get(k) ?? null, setItem: (k: string, v: string) => void kept.set(k, v) } }));
  afterEach(() => vi.unstubAllGlobals());
  it("is kept, and a broken one is the default", () => {
    expect(readTimelineView()).toEqual(DEFAULT_VIEW);
    writeTimelineView({ zoom: "months", group: "status", hideDone: false });
    expect(readTimelineView()).toEqual({ zoom: "months", group: "status", hideDone: false });
    kept.set("gid:timeline", "{");
    expect(readTimelineView()).toEqual(DEFAULT_VIEW);
  });
});

describe("rows", () => {
  const list = [task({ task_id: "a" }), task({ task_id: "b", due_date: day(2) }), task({ task_id: "c", status: "Complete" }), task({ task_id: "d", due_date: null })];
  const rows = (group: "none" | "status", folded: string[] = []) => rowsOf(list, { group, folded: new Set(folded), today, rowHeight: 44 });
  it("one under the other, without the ones that have no date", () => {
    expect(rows("none").map((r) => [r.key, r.top])).toEqual([["a", 0], ["b", 44], ["c", 88]]);
  });
  it("grouped and folded", () => {
    expect(rows("status", ["todo"]).map((r) => (r.kind === "group" ? `${r.label} ${r.count}` : r.key))).toEqual(["Overdue 1", "b", "To do 1", "Done 1", "c"]);
  });
  it("hide done hides only the ones from before today", () => {
    expect([isOldDone(list[2], today), isOldDone(task({ status: "Complete", due_date: day(2) }), today), isOldDone(list[1], today)]).toEqual([false, true, false]);
  });
});
