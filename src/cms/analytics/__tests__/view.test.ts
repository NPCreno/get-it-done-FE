import { describe, expect, it } from "vitest";
import { backendQuery, customOk, parseView, rangeLabel, viewDays, viewHref } from "../view";

const T = "2026-12-26";

describe("analytics view from the URL (ANL-01)", () => {
  it("reads the section, a preset range and compare (on by default)", () => {
    expect(parseView(["analytics", "growth"], { range: "7d" }, T)).toEqual({
      section: "growth",
      range: { kind: "preset", days: 7 },
      compare: true,
    });
    expect(parseView(["analytics"], {}, T)).toEqual({ section: "summary", range: { kind: "preset", days: 30 }, compare: true });
    expect(parseView(["analytics", "nope"], { range: "45d", compare: "0" }, T)).toEqual({
      section: "summary",
      range: { kind: "preset", days: 30 },
      compare: false,
    });
  });

  it("takes a custom range only when it is valid, not in the future and at most 365 days", () => {
    expect(parseView(["analytics"], { from: "2026-11-01", to: "2026-11-30" }, T).range).toEqual({
      kind: "custom",
      from: "2026-11-01",
      to: "2026-11-30",
    });
    expect(customOk("2026-11-01", "2026-12-27", T)).toBe(false);
    expect(customOk("2026-12-02", "2026-12-01", T)).toBe(false);
    expect(customOk("2025-12-26", "2026-12-26", T)).toBe(false);
    expect(customOk("2025-12-27", "2026-12-26", T)).toBe(true);
    expect(customOk("2026-02-30", "2026-03-01", T)).toBe(false);
  });

  it("builds the BE query, the URL, the label and the length", () => {
    const v = parseView(["analytics", "health"], { from: "2026-11-01", to: "2026-11-30", compare: "0" }, T);
    expect(backendQuery(v)).toEqual({ from: "2026-11-01", to: "2026-11-30" });
    expect(viewHref("feedback", v, { cat: "bug", q: "" })).toBe("/admin/analytics/feedback?from=2026-11-01&to=2026-11-30&compare=0&cat=bug");
    expect(rangeLabel(v)).toBe("1 Nov – 30 Nov");
    expect(viewDays(v)).toBe(30);
    const p = parseView(["analytics"], { range: "90d" }, T);
    expect(backendQuery(p)).toEqual({ days: "90", compare: "1" });
    expect(viewHref("growth", p)).toBe("/admin/analytics/growth?range=90d");
  });
});
