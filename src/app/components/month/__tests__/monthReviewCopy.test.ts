import { describe, expect, it } from "vitest";
import {
  EFFORT_MAX_PROJECTS,
  MONTH_REVIEW_COPY,
  activeDaysLabel,
  bestDayBox,
  earnedHeading,
  effortRows,
  monthCardTitle,
  reviewDayLabel,
  reviewSubtitle,
  reviewTitle,
  runValue,
  startNextLabel,
} from "../monthReviewCopy";
import { monthReviewHref, resolveReviewMonth, showStartNext } from "../monthReviewRoute";

/** RD-5 (board 19 "Month in review", plan 57b §3–§4, §7). */
describe("month in review copy", () => {
  it("pins every string, word for word", () => {
    expect(MONTH_REVIEW_COPY).toEqual({
      nav: "My month",
      previous: "Previous month",
      next: "Next month",
      tail: "Here's where it all went.",
      tasksDone: "tasks done",
      longestStreak: "longest streak",
      bestDay: "on your best day",
      calendar: "Every day you showed up",
      weekdays: ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"],
      weekdayNames: ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"],
      less: "Less",
      more: "More",
      effort: "Where your effort went",
      otherProjects: "Other projects",
      noProject: "No project",
      untitled: "Untitled project",
      effortEmpty: "No finished tasks this month.",
      card: { body: "See what you finished last month.", action: "See it", dismiss: "Dismiss", saveFailed: "Couldn't save that. Try again." },
    });
    expect(startNextLabel("2026-12")).toBe("Start December");
    expect(earnedHeading("2026-11")).toBe("Earned in November");
    expect(monthCardTitle("2026-11")).toBe("November, in review.");
    expect(activeDaysLabel(30)).toBe("active days out of 30");
  });

  it("the title: a past month, another year, the current month", () => {
    expect(reviewTitle("2026-11", "2026-12")).toEqual({ lead: "November, ", em: "in review", tail: "." });
    expect(reviewTitle("2025-11", "2026-12")).toEqual({ lead: "November 2025, ", em: "in review", tail: "." });
    expect(reviewTitle("2026-12", "2026-12")).toEqual({ lead: "December, ", em: "so far", tail: "." });
  });

  it("the subtitle: more, 1 more, fewer, equal, no previous month", () => {
    expect(reviewSubtitle(92, { month: "2026-10", total: 73 })).toBe("+19 tasks more than October. Here's where it all went.");
    expect(reviewSubtitle(74, { month: "2026-10", total: 73 })).toBe("+1 task more than October. Here's where it all went.");
    expect(reviewSubtitle(50, { month: "2026-10", total: 73 })).toBe("A quieter month than October. Here's where it all went.");
    expect(reviewSubtitle(73, { month: "2026-10", total: 73 })).toBe("Just like October. Here's where it all went.");
    expect(reviewSubtitle(12, { month: "2026-10", total: 0 })).toBe("Here's where it all went.");
  });

  it("the box labels: 1 day, best day null, Fri 13", () => {
    expect(runValue(1)).toBe("1 day");
    expect(runValue(12)).toBe("12 days");
    expect(runValue(0)).toBe("0 days");
    expect(bestDayBox(null)).toEqual({ value: "—", label: "on your best day" });
    expect(bestDayBox({ date: "2026-11-13", count: 9 })).toEqual({ value: "9", label: "on your best day, Fri 13" });
  });

  it("a day's words for screen readers", () => {
    expect(reviewDayLabel("2026-11-13", 9)).toBe("13 Nov: 9 done");
  });
});

describe("where your effort went", () => {
  const p = (id: string | null, name: string | null, count: number) => ({ project_id: id, name, count });

  it("board 19's rows: bars against the largest, No project last", () => {
    const rows = effortRows([p("a", "Website refresh", 31), p("b", "Move flat", 18), p("c", "Spanish, A2 level", 12), p(null, null, 19)]);
    expect(rows.map((r) => [r.name, r.count, r.pct])).toEqual([
      ["Website refresh", 31, 100],
      ["Move flat", 18, 58],
      ["Spanish, A2 level", 12, 39],
      ["No project", 19, 61],
    ]);
  });

  it("caps at five projects, then Other projects (their sum), then No project", () => {
    const many = [9, 8, 7, 6, 5, 4, 3].map((n, i) => p(`p${i}`, `P${i}`, n));
    const rows = effortRows([...many, p(null, null, 2)]);
    expect(EFFORT_MAX_PROJECTS).toBe(5);
    expect(rows.map((r) => r.name)).toEqual(["P0", "P1", "P2", "P3", "P4", "Other projects", "No project"]);
    expect(rows[5].count).toBe(7);
    expect(rows[5].pct).toBe(78);
  });

  it("no No project row at 0; an unnamed project; empty", () => {
    expect(effortRows([p("a", "A", 3), p(null, null, 0)]).map((r) => r.name)).toEqual(["A"]);
    expect(effortRows([p("a", null, 3)])[0].name).toBe("Untitled project");
    expect(effortRows([])).toEqual([]);
  });
});

describe("the /month route", () => {
  it("the default is the current month; invalid or future months are replaced", () => {
    expect(resolveReviewMonth(null, "2026-12")).toEqual({ month: "2026-12", replace: false });
    expect(resolveReviewMonth("2026-11", "2026-12")).toEqual({ month: "2026-11", replace: false });
    expect(resolveReviewMonth("2027-01", "2026-12")).toEqual({ month: "2026-12", replace: true });
    expect(resolveReviewMonth("2026-13", "2026-12")).toEqual({ month: "2026-12", replace: true });
    expect(resolveReviewMonth("nope", "2026-12")).toEqual({ month: "2026-12", replace: true });
  });

  it("links, and Start <next month> only from the month card for the previous month", () => {
    expect(monthReviewHref("2026-11")).toBe("/month?month=2026-11");
    expect(monthReviewHref("2026-11", true)).toBe("/month?month=2026-11&from=prompt");
    expect(showStartNext("prompt", "2026-11", "2026-11")).toBe(true);
    expect(showStartNext(null, "2026-11", "2026-11")).toBe(false);
    expect(showStartNext("prompt", "2026-10", "2026-11")).toBe(false);
  });
});
