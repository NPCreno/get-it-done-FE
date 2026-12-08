/** RD-6 (plan 58 §4): what robots.txt allows and disallows, and what the sitemap lists. */
export const ROBOTS_ALLOW = ["/", "/pricing", "/demo", "/developer"];
export const ROBOTS_DISALLOW = ["/api/", "/dashboard", "/projects", "/notifications", "/profileSettings", "/month", "/oauth"];
/** DEV-01c adds `/developer`; `sitemap.ts` adds each published case study from `getDeveloperData()`. */
export const SITEMAP_PATHS = ["/", "/pricing", "/developer"];
