import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { MonthSchema, StreakSchema, TodaySchema } from "../responses";

/**
 * R6 (BE R6a §1–§2). The fixtures follow R6a's shapes; once R6a exports its own, `pnpm contract:sync` replaces
 * the ones with the same names and this test reads them.
 */
const dir = join(__dirname, "..", "__fixtures__");
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const data = (name: string): any => JSON.parse(readFileSync(join(dir, `${name}.json`), "utf8")).data;

describe("R6 response schemas", () => {
  it("today: done today (newest first), done and planned counts", () => {
    const t = TodaySchema.parse(data("today"));
    expect(t.doneCount).toBe(t.doneToday.length);
    expect(t.plannedCount).toBeGreaterThanOrEqual(t.doneCount);
    const times = t.doneToday.map((d) => Date.parse(d.completedAt));
    expect([...times].sort((a, b) => b - a)).toEqual(times);
    expect(TodaySchema.safeParse({ ...data("today"), date: "2026-12-07T00:00:00Z" }).success).toBe(false);
    expect(TodaySchema.safeParse({ ...data("today"), doneCount: "2" }).success).toBe(false);
  });

  it("month: only days with a count, totals, and a best day or null", () => {
    const m = MonthSchema.parse(data("month"));
    expect(m.days.every((d) => d.count > 0)).toBe(true);
    expect(m.total).toBe(m.days.reduce((n, d) => n + d.count, 0));
    expect(m.bestDay).toEqual({ date: "2026-12-04", count: 4 });
    expect(MonthSchema.parse(data("month-empty")).bestDay).toBeNull();
    expect(MonthSchema.safeParse({ ...data("month"), month: "2026-13" }).success).toBe(false);
    expect(MonthSchema.safeParse({ ...data("month"), bestDay: undefined }).success).toBe(false);
  });

  it("streak: the new fields, and an older BE's { count } with defaults", () => {
    expect(StreakSchema.parse(data("streak-longest"))).toEqual({
      count: 5,
      longest: 5,
      isLongest: true,
      newMilestoneToday: false,
      nextMilestone: 7,
    });
    expect(StreakSchema.parse(data("streak"))).toEqual({
      count: data("streak").count,
      longest: data("streak").count,
      isLongest: false,
      newMilestoneToday: false,
      nextMilestone: null,
    });
    expect(StreakSchema.safeParse({ count: 3, nextMilestone: 0 }).success).toBe(false);
  });
});
