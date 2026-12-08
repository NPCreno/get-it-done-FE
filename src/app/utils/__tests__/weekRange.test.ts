import { afterAll, describe, expect, it } from "vitest";
import { getWeekRange } from "../utils";

/** R6b: R6a reads the trend's bare yyyy-mm-dd as a local day, so the week range must be local dates. */
describe("getWeekRange gives local dates", () => {
  const before = process.env.TZ;
  afterAll(() => {
    process.env.TZ = before;
  });

  it("Monday 07:00 in Manila is still that Monday (UTC is Sunday 23:00)", () => {
    process.env.TZ = "Asia/Manila";
    expect(getWeekRange("2026-12-06T23:00:00.000Z")).toEqual({ start: "2026-12-07", end: "2026-12-13" });
  });

  it("Sunday evening in New York belongs to the week that started on Monday", () => {
    process.env.TZ = "America/New_York";
    expect(getWeekRange("2026-12-14T01:00:00.000Z")).toEqual({ start: "2026-12-07", end: "2026-12-13" });
  });
});
