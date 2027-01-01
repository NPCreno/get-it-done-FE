import { describe, expect, it } from "vitest";
import robots from "../../app/robots";
import sitemap from "../../app/sitemap";
import { isOpenRoute } from "../openRoutes";
import { ROBOTS_ALLOW, ROBOTS_DISALLOW, SITEMAP_PATHS } from "../seoRoutes";
import { DEFAULT_SITE_URL, siteUrl } from "../siteUrl";

describe("RD-6 §4: robots, sitemap and the site URL", () => {
  it("robots allows the public pages and disallows the app and the API", () => {
    expect(ROBOTS_ALLOW).toEqual(["/", "/pricing", "/demo", "/developer", "/updates", "/privacy", "/terms", "/data-deletion"]);
    for (const p of ["/api/", "/dashboard", "/projects", "/notifications", "/profileSettings", "/month", "/oauth", "/admin", "/cms-api/"]) expect(ROBOTS_DISALLOW).toContain(p);
    const r = robots();
    expect(r.rules).toEqual({ userAgent: "*", allow: ROBOTS_ALLOW, disallow: ROBOTS_DISALLOW });
    expect(r.sitemap).toBe(new URL("/sitemap.xml", siteUrl()).toString());
  });

  it("the sitemap is /, /pricing, /developer, /updates, /privacy, /terms, /data-deletion, each published case study and each release, absolute (DEV-01c: no drafts; CMS off = code content)", async () => {
    expect(SITEMAP_PATHS).toEqual(["/", "/pricing", "/developer", "/updates", "/privacy", "/terms", "/data-deletion"]);
    const releases = ["1.10.0", "1.9.5", "1.9.4", "1.9.3", "1.9.2", "1.9.1", "1.9.0", "1.8.0", "1.7.0", "1.6.0", "1.5.0", "1.4.0", "1.3.0", "1.2.0", "1.1.0", "1.0.0"].map((v) => `/updates/${v}`);
    expect((await sitemap()).map((e) => new URL(e.url).pathname)).toEqual([
      "/", "/pricing", "/developer", "/updates", "/privacy", "/terms", "/data-deletion", "/developer/projects/get-it-done", "/developer/projects/stash-it", ...releases,
    ]);
  });

  it("every allowed page but / is open in the middleware (/ is open signed out)", () => {
    for (const p of ROBOTS_ALLOW.filter((p) => p !== "/")) expect(isOpenRoute(p)).toBe(true);
    for (const p of ROBOTS_DISALLOW) expect(isOpenRoute(p.replace(/\/$/, ""))).toBe(false);
  });

  it("siteUrl uses NEXT_PUBLIC_SITE_URL when it is an absolute http(s) URL, else the default", () => {
    expect(siteUrl("https://example.com").origin).toBe("https://example.com");
    for (const bad of [undefined, "", "not a url", "ftp://example.com"]) expect(siteUrl(bad).toString()).toBe(new URL(DEFAULT_SITE_URL).toString());
  });
});
