/**
 * PERF-03: Core Web Vitals from real visits. `components/WebVitals` sends each metric the browser reports to
 * `POST /api/vitals` (a beacon, same origin, so the CSP's `connect-src 'self'` covers it), and the route writes one
 * `[vitals]` line to the server log: Vercel's runtime logs are the dashboard, with no third-party service or account.
 * The line holds the metric, its value and rating, the page's route shape (ids become `:id`, no query string) and the
 * navigation type. Nothing about the visitor.
 */

export const VITALS_PATH = "/api/vitals";

/** A beacon is under 200 bytes; anything far bigger is not one. */
export const VITALS_MAX_BYTES = 2 * 1024;

export const VITAL_NAMES = ["LCP", "INP", "CLS", "FCP", "TTFB"] as const;
export type VitalName = (typeof VITAL_NAMES)[number];

const RATINGS = ["good", "needs-improvement", "poor"] as const;
const NAVIGATION_TYPES = ["navigate", "reload", "back-forward", "back-forward-cache", "prerender", "restore"] as const;

export interface VitalReport {
  name: VitalName;
  value: number;
  rating: (typeof RATINGS)[number];
  page: string;
  nav: string;
}

const ID_SEGMENT = /^(?:\d+|[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}|[0-9a-f]{24}|[A-Za-z0-9_-]{20,})$/i;

/** `/projects/3f2c…?tab=x#y` -> `/projects/:id`: the route, never an id or a query string. */
export function pageShape(path: unknown): string {
  if (typeof path !== "string" || !path.startsWith("/")) return "-";
  const bare = path.split(/[?#]/)[0].slice(0, 200);
  return bare
    .split("/")
    .map((seg) => (ID_SEGMENT.test(seg) ? ":id" : seg.replace(/[^A-Za-z0-9._~-]/g, "")))
    .join("/");
}

/** The beacon's body as a report, or null when it isn't one. CLS keeps 3 decimals, the rest are whole ms. */
export function parseVital(text: string): VitalReport | null {
  let body: unknown;
  try {
    body = JSON.parse(text);
  } catch {
    return null;
  }
  if (!body || typeof body !== "object" || Array.isArray(body)) return null;
  const b = body as Record<string, unknown>;
  const name = VITAL_NAMES.find((n) => n === b.name);
  if (!name || typeof b.value !== "number" || !Number.isFinite(b.value) || b.value < 0) return null;
  const rating = RATINGS.find((r) => r === b.rating);
  if (!rating) return null;
  const nav = NAVIGATION_TYPES.find((t) => t === b.nav) ?? "-";
  const value = name === "CLS" ? Math.round(b.value * 1000) / 1000 : Math.round(b.value);
  return { name, value, rating, page: pageShape(b.page), nav };
}

export const vitalLine = (r: VitalReport) => `[vitals] ${r.name}=${r.value} ${r.rating} page=${r.page} nav=${r.nav}`;
