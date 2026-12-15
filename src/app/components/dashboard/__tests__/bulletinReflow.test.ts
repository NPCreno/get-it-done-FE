import { describe, expect, it } from "vitest";
import { flameStage } from "../LegacyFlame";
import { bestDay } from "../TrendCard";
import { textSize } from "../../bulletin/TextWidget";

describe("FEAT-16g bulletin reflow helpers", () => {
  it("keeps the legacy flame stages: grey, orange, flicker at 6-7, real fire past 7", () => {
    expect([0, 1, 5, 6, 7, 8, 30].map(flameStage)).toEqual(["off", "on", "on", "fire", "fire", "blaze", "blaze"]);
  });

  it("finds the week's best day, or none when nothing was done", () => {
    const d = (day: string, completed: number) => ({ date: day, day, completed });
    expect(bestDay([d("Mon", 2), d("Thu", 5), d("Fri", 5)])).toEqual({ day: "Thu", count: 5 });
    expect(bestDay([d("Mon", 0)])).toBeNull();
  });

  it("sizes text by rows: 26 / 30 / 44, labels 14, quotes 75%", () => {
    expect([1, 2, 3, 4].map((r) => textSize("heading", r))).toEqual([26, 30, 44, 44]);
    expect(textSize("label", 3)).toBe(14);
    expect(textSize("quote", 3)).toBe(33);
    expect(textSize("hand", 1)).toBe(26);
  });
});
