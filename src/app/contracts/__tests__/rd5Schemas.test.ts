import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { NotificationPreferencesSchema, ReviewMonthSchema, TodaySchema } from "../responses";
import { UpdatePreferencesRequestSchema } from "../requests";

/**
 * RD-5 (BE RD-5a §1–§3). `review-month-fe` and `today-left` are FE fixtures written against plan 57a (a full
 * past month with a "no project" row); `review-month`, `today` and `preferences` are the BE's (`pnpm contract:sync`).
 */
const dir = join(__dirname, "..", "__fixtures__");
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const data = (name: string): any => JSON.parse(readFileSync(join(dir, `${name}.json`), "utf8")).data;

describe("RD-5 response schemas", () => {
  it("today: leftToday rows with the recurring flag", () => {
    const t = TodaySchema.parse(data("today-left"));
    expect(t.leftToday.map((l) => [l.title, l.recurring])).toEqual([
      ["30-minute run", false],
      ["Stretch", true],
    ]);
  });

  it("today: an R6a payload without leftToday still parses, with none left", () => {
    const old = data("today-left");
    delete old.leftToday;
    expect(TodaySchema.parse(old).leftToday).toEqual([]);
    expect(TodaySchema.parse(data("today")).leftToday).toBeInstanceOf(Array);
  });

  it("today: a leftToday row without recurring reads as not recurring; a bad due date fails", () => {
    const d = data("today-left");
    const row = { ...d.leftToday[0] };
    delete row.recurring;
    expect(TodaySchema.parse({ ...d, leftToday: [row] }).leftToday[0].recurring).toBe(false);
    expect(TodaySchema.safeParse({ ...d, leftToday: [{ ...row, due_date: "soon" }] }).success).toBe(false);
  });

  it("review month: the totals, the previous month, projects (null last) and awards", () => {
    const r = ReviewMonthSchema.parse(data("review-month-fe"));
    expect(r.daysInMonth).toBe(30);
    expect(r.previous).toEqual({ month: "2026-10", total: 4 });
    expect(r.projects.at(-1)?.project_id).toBeNull();
    expect(r.awards[0].label).toBe("7-day streak");
  });

  it("review month (BE fixture): the current month counts the days so far", () => {
    const r = ReviewMonthSchema.parse(data("review-month"));
    expect(r.month).toBe("2026-12");
    expect(r.daysInMonth).toBe(8);
    expect(r.previous).toEqual({ month: "2026-11", total: 0 });
    expect(r.awards.map((a) => a.label)).toEqual(["First task done", "1-day streak"]);
  });

  it("today and preferences (BE fixtures): leftToday rows and monthReviewSeen", () => {
    expect(TodaySchema.parse(data("today")).leftToday.map((l) => l.recurring)).toEqual([false, true, true]);
    expect(NotificationPreferencesSchema.parse(data("preferences")).monthReviewSeen).toBeNull();
  });

  it("review month: rejects a bad month, a missing field and a bestDay that isn't null or a day", () => {
    const d = data("review-month-fe");
    expect(ReviewMonthSchema.safeParse({ ...d, month: "2026-13" }).success).toBe(false);
    expect(ReviewMonthSchema.safeParse({ ...d, longestRun: undefined }).success).toBe(false);
    expect(ReviewMonthSchema.safeParse({ ...d, bestDay: undefined }).success).toBe(false);
    expect(ReviewMonthSchema.parse({ ...d, bestDay: null }).bestDay).toBeNull();
  });

  it("preferences: monthReviewSeen is YYYY-MM or null, and defaults to null when absent", () => {
    const base = {
      notifyTaskReminders: true,
      notifyFocusFinished: true,
      notifyDailySummary: true,
      notifyWeeklyRecap: false,
      timeZone: "Asia/Manila",
      passwordChangedAt: null,
      createdAt: "2026-01-01T00:00:00.000Z",
    };
    expect(NotificationPreferencesSchema.parse(base).monthReviewSeen).toBeNull();
    expect(NotificationPreferencesSchema.parse({ ...base, monthReviewSeen: "2026-11" }).monthReviewSeen).toBe("2026-11");
    expect(NotificationPreferencesSchema.safeParse({ ...base, monthReviewSeen: "2026-11-01" }).success).toBe(false);
  });

  it("preferences body: monthReviewSeen must be YYYY-MM", () => {
    expect(UpdatePreferencesRequestSchema.safeParse({ monthReviewSeen: "2026-12" }).success).toBe(true);
    expect(UpdatePreferencesRequestSchema.safeParse({ monthReviewSeen: "2026-1" }).success).toBe(false);
  });
});
