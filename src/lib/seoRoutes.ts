/** RD-6 (plan 58 §4): what robots.txt allows and disallows, and what the sitemap lists. */
export const ROBOTS_ALLOW = ["/", "/pricing", "/demo", "/developer", "/updates", "/privacy", "/terms", "/data-deletion"];
/** CMS-01: plus the Payload admin and its REST API. */
export const ROBOTS_DISALLOW = ["/api/", "/dashboard", "/projects", "/notifications", "/profileSettings", "/month", "/feedback", "/trash", "/oauth", "/admin", "/cms-api/"];
/**
 * DEV-01c adds `/developer`; `sitemap.ts` adds each published case study (CMS-01: from `getDeveloperContent()`).
 * UPD-01 adds `/updates`; `sitemap.ts` adds each published release (from `getUpdatesContent(false)`).
 * LEGAL-01 adds `/privacy` and `/terms`; FEAT-04c `/data-deletion`.
 */
export const SITEMAP_PATHS = ["/", "/pricing", "/developer", "/updates", "/privacy", "/terms", "/data-deletion"];
