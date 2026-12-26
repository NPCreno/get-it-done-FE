import { describe, expect, it } from "vitest";
import { isOpenRoute, openRoutes } from "../openRoutes";

describe("D7 + RD-6 + DEV-01c + FEAT-02 + UPD-01: isOpenRoute", () => {
  it.each(["/demo", "/demo/", "/demo/x", "/demo/x/y", "/pricing", "/pricing/", "/robots.txt", "/sitemap.xml", "/opengraph-image", "/developer", "/developer/", "/developer/projects/stash-it", "/developer/projects/unknown", "/reset-password", "/reset-password/", "/updates", "/updates/1.8.0", "/verify-email", "/auth/callback/google", "/auth/callback/discord"])("%s is open", (p) =>
    expect(isOpenRoute(p)).toBe(true)
  );
  it.each(["/", "/demonstration", "/demos", "/dashboard", "/login", "/signup", "/x/demo", "/api/demo", "/Demo", "/pricingx", "/pricing-old", "/x/pricing", "/developers", "/developer-old", "/x/developer", "/Developer", "/reset-passwords", "/x/reset-password", "/forgot-password", "/updatesx", "/x/updates", "/Updates"])(
    "%s is not open",
    (p) => expect(isOpenRoute(p)).toBe(false)
  );
  it("is the demo, /pricing, the SEO metadata routes, the developer portfolio, the reset link's page and the release history", () =>
    expect([...openRoutes]).toEqual(["/demo", "/pricing", "/robots.txt", "/sitemap.xml", "/opengraph-image", "/developer", "/reset-password", "/updates", "/verify-email", "/privacy", "/terms", "/data-deletion", "/auth/callback"]));
});
