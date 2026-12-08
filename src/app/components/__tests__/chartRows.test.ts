import { describe, expect, it } from "vitest";
import { distributionRows, trendRows } from "../chartRows";

describe("trendRows", () => {
  it("lists the chart data as given", () => {
    const data = [
      { day: "Sun", completed: 0 },
      { day: "Mon", completed: 3 },
    ];
    expect(trendRows(data)).toEqual([
      ["Sun", 0],
      ["Mon", 3],
    ]);
  });
  it("is empty for no data", () => {
    expect(trendRows([])).toEqual([]);
  });
});

describe("distributionRows", () => {
  it("lists every slice and a total that adds up", () => {
    const data = [
      { title: "Work", value: 4 },
      { title: "Home", value: 2 },
    ];
    const rows = distributionRows(data);
    expect(rows.slice(0, 2)).toEqual([
      ["Work", 4],
      ["Home", 2],
    ]);
    expect(rows[rows.length - 1]).toEqual(["Total", 6]);
  });
});

