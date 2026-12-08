import { describe, expect, it } from "vitest";
import { isOpenRoute, openRoutes } from "../openRoutes";

describe("D7 + RD-6 + DEV-01c: isOpenRoute", () => {
  it.each(["/demo", "/demo/", "/demo/x", "/demo/x/y", "/pricing", "/pricing/", "/robots.txt", "/sitemap.xml", "/opengraph-image", "/developer", "/developer/", "/developer/projects/stash-it", "/developer/projects/unknown"])("%s is open", (p) =>
    expect(isOpenRoute(p)).toBe(true)
  );
  it.each(["/", "/demonstration", "/demos", "/dashboard", "/login", "/signup", "/x/demo", "/api/demo", "/Demo", "/pricingx", "/pricing-old", "/x/pricing", "/developers", "/developer-old", "/x/developer", "/Developer"])(
    "%s is not open",
    (p) => expect(isOpenRoute(p)).toBe(false)
  );
  it("is the demo, /pricing, the SEO metadata routes and the developer portfolio", () =>
    expect([...openRoutes]).toEqual(["/demo", "/pricing", "/robots.txt", "/sitemap.xml", "/opengraph-image", "/developer"]));
});
