import { describe, expect, it } from "vitest";
import { mondayLead, reviewLevel, reviewWeeks } from "../monthReviewGrid";

/** RD-5 (board 19 "Every day you showed up", plan 57b §3, §7). */
describe("month in review calendar", () => {
  it("is Monday first: November 2026 starts on a Sunday, so six blanks (as board 19 draws)", () => {
    expect(mondayLead("2026-11")).toBe(6);
    expect(mondayLead("2026-06")).toBe(0); // 1 June 2026 is a Monday
    const weeks = reviewWeeks("2026-11", [], "2026-12-01");
    expect(weeks[0].slice(0, 6)).toEqual([null, null, null, null, null, null]);
    expect(weeks[0][6]?.day).toBe(1);
    expect(weeks.every((w) => w.length === 7)).toBe(true);
    expect(weeks.flat().filter(Boolean)).toHaveLength(30);
  });

  it("levels: 0, 1–2, 3–4, 5–6, 7+", () => {
    expect([0, 1, 2, 3, 4, 5, 6, 7, 12].map(reviewLevel)).toEqual([0, 1, 1, 2, 2, 3, 3, 4, 4]);
    const weeks = reviewWeeks("2026-11", [{ date: "2026-11-13", count: 9 }, { date: "2026-11-02", count: 3 }], "2026-12-01");
    const cells = weeks.flat().filter((c) => c !== null);
    expect(cells.find((c) => c.day === 13)).toMatchObject({ count: 9, level: 4 });
    expect(cells.find((c) => c.day === 2)).toMatchObject({ count: 3, level: 2 });
    expect(cells.find((c) => c.day === 3)).toMatchObject({ count: 0, level: 0 });
  });

  it("the current month's days after today are blank", () => {
    const cells = reviewWeeks("2026-12", [{ date: "2026-12-08", count: 2 }], "2026-12-08").flat();
    const days = cells.filter((c) => c !== null).map((c) => c.day);
    expect(days).toEqual([1, 2, 3, 4, 5, 6, 7, 8]);
    expect(cells.length % 7).toBe(0);
  });
});
