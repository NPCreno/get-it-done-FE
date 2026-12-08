import { describe, expect, it } from "vitest";
import { isOpenRoute, openRoutes } from "../openRoutes";

describe("D7 + RD-6: isOpenRoute", () => {
  it.each(["/demo", "/demo/", "/demo/x", "/demo/x/y", "/pricing", "/pricing/", "/robots.txt", "/sitemap.xml", "/opengraph-image"])("%s is open", (p) =>
    expect(isOpenRoute(p)).toBe(true)
  );
  it.each(["/", "/demonstration", "/demos", "/dashboard", "/login", "/signup", "/x/demo", "/api/demo", "/Demo", "/pricingx", "/pricing-old", "/x/pricing"])(
    "%s is not open",
    (p) => expect(isOpenRoute(p)).toBe(false)
  );
  it("is the demo, /pricing and the SEO metadata routes", () =>
    expect([...openRoutes]).toEqual(["/demo", "/pricing", "/robots.txt", "/sitemap.xml", "/opengraph-image"]));
});
