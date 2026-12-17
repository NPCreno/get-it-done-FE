import { describe, expect, it } from "vitest";
import { monthOptions } from "../monthOptions";

const DEC = new Date(2026, 11, 17);
const values = (o: { value: string }[]) => o.map((m) => m.value);

describe("UX-07 Task Distribution month options", () => {
  it("lists only the months with data, plus the selected one, in order", () => {
    expect(values(monthOptions([11, 9], "12", DEC))).toEqual(["9", "11", "12"]);
    expect(monthOptions([11], "11", DEC)).toEqual([{ value: "11", label: "November" }]);
  });

  it("keeps the selected month when it has no data", () => {
    expect(values(monthOptions([], "12", DEC))).toEqual(["12"]);
  });

  it("lists the months so far until the months load (or if they fail)", () => {
    expect(values(monthOptions(undefined, "3", new Date(2026, 2, 1)))).toEqual(["1", "2", "3"]);
  });

  it("never lists a month after the current one", () => {
    expect(values(monthOptions([2, 7], "2", new Date(2026, 3, 10)))).toEqual(["2"]);
  });
});
