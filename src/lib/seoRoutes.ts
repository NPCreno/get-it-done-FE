/** RD-6 (plan 58 §4): what robots.txt allows and disallows, and what the sitemap lists. */
export const ROBOTS_ALLOW = ["/", "/pricing", "/demo", "/developer"];
/** CMS-01: plus the Payload admin and its REST API. */
export const ROBOTS_DISALLOW = ["/api/", "/dashboard", "/projects", "/notifications", "/profileSettings", "/month", "/oauth", "/admin", "/cms-api/"];
/** DEV-01c adds `/developer`; `sitemap.ts` adds each published case study (CMS-01: from `getDeveloperContent()`). */
export const SITEMAP_PATHS = ["/", "/pricing", "/developer"];
