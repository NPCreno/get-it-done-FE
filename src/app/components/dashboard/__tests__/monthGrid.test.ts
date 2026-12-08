import { describe, expect, it } from "vitest";
import { daysInMonth, firstWeekday, heatLevel, monthWeeks } from "../monthGrid";
import { localDateIn, localMonthIn, shiftMonth } from "@/lib/localDay";

describe("R6 month grid (board 18 \"November so far\")", () => {
  it("weeks start on Sunday; days outside the month are blank", () => {
    const weeks = monthWeeks("2026-12", [], "2026-12-08"); // 1 Dec 2026 is a Tuesday
    expect(firstWeekday("2026-12")).toBe(2);
    expect(weeks[0].slice(0, 2)).toEqual([null, null]);
    expect(weeks[0][2]?.date).toBe("2026-12-01");
    expect(weeks.every((w) => w.length === 7)).toBe(true);
    expect(weeks.flat().filter(Boolean)).toHaveLength(31);
    expect(weeks[weeks.length - 1].slice(-2)).toEqual([null, null]); // 31 Dec is a Thursday
  });

  it("November 2026 starts on Sunday, as drawn", () => {
    const weeks = monthWeeks("2026-11", [], "2026-11-25");
    expect(weeks[0][0]?.day).toBe(1);
    expect(weeks).toHaveLength(5);
  });

  it("levels follow the board: 0, 1, 2, 3, 4 and more", () => {
    expect([0, 1, 2, 3, 4, 9].map(heatLevel)).toEqual([0, 1, 2, 3, 4, 4]);
    const cells = monthWeeks("2026-11", [{ date: "2026-11-09", count: 3 }, { date: "2026-11-10", count: 7 }], "2026-11-25").flat();
    expect(cells.find((c) => c?.date === "2026-11-09")?.level).toBe(3);
    expect(cells.find((c) => c?.date === "2026-11-10")).toMatchObject({ count: 7, level: 4 });
  });

  it("flags today and the future days of the current month", () => {
    const cells = monthWeeks("2026-11", [{ date: "2026-11-25", count: 4 }], "2026-11-25").flat();
    expect(cells.find((c) => c?.date === "2026-11-25")).toMatchObject({ today: true, future: false, level: 4 });
    expect(cells.find((c) => c?.date === "2026-11-26")).toMatchObject({ today: false, future: true, level: 0 });
    expect(cells.filter((c) => c?.future)).toHaveLength(5);
    // A past month has neither.
    expect(monthWeeks("2026-10", [], "2026-11-25").flat().some((c) => c?.today || c?.future)).toBe(false);
  });

  it("February in a leap year, and a month starting on Saturday", () => {
    expect(daysInMonth("2028-02")).toBe(29);
    expect(daysInMonth("2026-02")).toBe(28);
    expect(firstWeekday("2026-08")).toBe(6); // 1 Aug 2026 is a Saturday
    const aug = monthWeeks("2026-08", [], "2026-12-08");
    expect(aug[0].slice(0, 6)).toEqual([null, null, null, null, null, null]);
    expect(aug[0][6]?.day).toBe(1);
    expect(aug).toHaveLength(6);
  });

  it("local days: the date and month in a zone, and month arithmetic", () => {
    const t = new Date("2026-12-01T03:30:00Z"); // 22:30 on 30 Nov in New York
    expect(localDateIn("America/New_York", t)).toBe("2026-11-30");
    expect(localDateIn("Asia/Manila", t)).toBe("2026-12-01");
    expect(localMonthIn("America/New_York", t)).toBe("2026-11");
    expect(shiftMonth("2026-01", -1)).toBe("2025-12");
    expect(shiftMonth("2026-12", 1)).toBe("2027-01");
  });
});
