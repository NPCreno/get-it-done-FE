import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import path from "node:path";
import { firstLoadEntries, overBudget, routeOf } from "../../scripts/bundle-rules.mjs";

/** PERF-03: the rules behind `pnpm bundle:report` and the CI bundle budget. */
describe("PERF-03 bundle rules", () => {
  it("turns an entry name into its URL", () => {
    expect(routeOf("app/(frontend)/(routes)/projects/[id]/page")).toBe("/projects/[id]");
    expect(routeOf("app/(frontend)/(marketing)/page")).toBe("/");
    expect(routeOf("app/page")).toBe("/");
  });

  it("counts the page and every layout or boundary above it", () => {
    const entries = {
      "app/(frontend)/layout": [],
      "app/(frontend)/error": [],
      "app/(frontend)/(routes)/layout": [],
      "app/(frontend)/(routes)/loading": [],
      "app/(frontend)/(routes)/dashboard/page": [],
      "app/(frontend)/(marketing)/layout": [],
    };
    expect(firstLoadEntries("app/(frontend)/(routes)/dashboard/page", entries)).toEqual([
      "app/(frontend)/layout",
      "app/(frontend)/error",
      "app/(frontend)/(routes)/layout",
      "app/(frontend)/(routes)/loading",
      "app/(frontend)/(routes)/dashboard/page",
    ]);
  });

  it("flags a page over its own limit, or over the default", () => {
    const pages = [
      { route: "/a", firstLoadKiB: 101 },
      { route: "/b", firstLoadKiB: 150 },
      { route: "/c", firstLoadKiB: 90 },
    ];
    expect(overBudget(pages, { "*": 100, "/b": 200 }).map((p: { route: string }) => p.route)).toEqual(["/a"]);
    expect(overBudget(pages, {})).toEqual([]);
  });

  it("the budget file has a default and only numbers", () => {
    const budget = JSON.parse(readFileSync(path.resolve(__dirname, "../../bundle-budget.json"), "utf8"));
    expect(typeof budget.routes["*"]).toBe("number");
    for (const [route, limit] of Object.entries(budget.routes)) expect(typeof limit, route).toBe("number");
  });
});
