import { describe, expect, it } from "vitest";
import { avg, byWeek, changeAbs, changePct, changePts, pct, timeUtc } from "../format";

describe("analytics formatting (ANL-01)", () => {
  it("shows small groups as <5 and missing shares as –", () => {
    expect(pct(0.456)).toBe("46%");
    expect(pct(null)).toBe("–");
    expect(pct(null, true)).toBe("<5");
  });

  it("deltas carry an arrow and words, and know when up is bad", () => {
    expect(changePct(112, 100)).toMatchObject({ text: "▲ 12%", dir: "up", good: true });
    expect(changePct(37, 26, false)).toMatchObject({ text: "▲ 42%", good: false });
    expect(changePct(5, 0)?.text).toBe("▲ new");
    expect(changePct(null, 3)).toBeNull();
    expect(changePts(0.23, 0.21)).toMatchObject({ text: "▲ 2 pts" });
    expect(changePts(0.8, 0.81)).toMatchObject({ text: "▼ 1 pt", dir: "down", good: false });
    expect(changeAbs(4, 2)).toMatchObject({ text: "▲ 2", label: "up 2 from the previous period" });
  });

  it("averages, weeks and times", () => {
    expect(avg([1, null, 4])).toBe(2.5);
    expect(avg([20, 31])).toBe(26);
    expect(avg([null])).toBeNull();
    expect(byWeek([{ date: "2026-12-20" }, { date: "2026-12-21" }, { date: "2026-12-22" }], () => 1)).toEqual([
      { date: "2026-12-14", value: 1 },
      { date: "2026-12-21", value: 2 },
    ]);
    expect(timeUtc("2026-12-26T09:40:00.000Z")).toBe("26 Dec, 09:40 UTC");
  });
});
