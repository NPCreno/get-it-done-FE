import { describe, expect, it } from "vitest";
import robots from "../../app/robots";
import sitemap from "../../app/sitemap";
import { isOpenRoute } from "../openRoutes";
import { ROBOTS_ALLOW, ROBOTS_DISALLOW, SITEMAP_PATHS } from "../seoRoutes";
import { DEFAULT_SITE_URL, siteUrl } from "../siteUrl";

describe("RD-6 §4: robots, sitemap and the site URL", () => {
  it("robots allows the public pages and disallows the app and the API", () => {
    expect(ROBOTS_ALLOW).toEqual(["/", "/pricing", "/demo", "/developer"]);
    for (const p of ["/api/", "/dashboard", "/projects", "/notifications", "/profileSettings", "/month", "/oauth", "/admin", "/cms-api/"]) expect(ROBOTS_DISALLOW).toContain(p);
    const r = robots();
    expect(r.rules).toEqual({ userAgent: "*", allow: ROBOTS_ALLOW, disallow: ROBOTS_DISALLOW });
    expect(r.sitemap).toBe(new URL("/sitemap.xml", siteUrl()).toString());
  });

  it("the sitemap is /, /pricing, /developer and each published case study, absolute (DEV-01c: no drafts; CMS off = code content)", async () => {
    expect(SITEMAP_PATHS).toEqual(["/", "/pricing", "/developer"]);
    expect((await sitemap()).map((e) => new URL(e.url).pathname)).toEqual(["/", "/pricing", "/developer", "/developer/projects/get-it-done", "/developer/projects/stash-it"]);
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
