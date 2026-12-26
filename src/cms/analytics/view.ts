import { ANALYTICS_DAYS_DEFAULT, ANALYTICS_DAYS_MAX, ANALYTICS_PRESETS } from "@/app/contracts/analytics";

/**
 * ANL-01: what an analytics URL asks for: the section (`/admin/analytics/<section>`), the range
 * (`?range=7d|30d|90d`, or `?from=YYYY-MM-DD&to=YYYY-MM-DD` up to 365 days) and compare (on unless `compare=0`).
 * The URL keeps all three, so a view can be shared with another admin. Pure, so the server and the controls agree.
 */
export const SECTIONS = ["summary", "growth", "engagement", "health", "feedback"] as const;
export type Section = (typeof SECTIONS)[number];
export const SECTION_LABELS: Record<Section, string> = {
  summary: "Summary",
  growth: "Growth",
  engagement: "Engagement",
  health: "Health",
  feedback: "Feedback",
};

export type ViewRange = { kind: "preset"; days: number } | { kind: "custom"; from: string; to: string };
export interface View {
  section: Section;
  range: ViewRange;
  compare: boolean;
}

type Params = Record<string, string | string[] | undefined> | undefined;
const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);
const DAY = /^\d{4}-\d{2}-\d{2}$/;
const DAY_MS = 86_400_000;

export function utcToday(now = new Date()): string {
  return now.toISOString().slice(0, 10);
}

export function addDays(day: string, n: number): string {
  return new Date(Date.parse(`${day}T00:00:00Z`) + n * DAY_MS).toISOString().slice(0, 10);
}

export function validDay(v: unknown): v is string {
  if (typeof v !== "string" || !DAY.test(v)) return false;
  const t = Date.parse(`${v}T00:00:00Z`);
  return !Number.isNaN(t) && new Date(t).toISOString().slice(0, 10) === v;
}

/** Days from `from` to `to`, both included. */
export function spanDays(from: string, to: string): number {
  return Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / DAY_MS) + 1;
}

/** A custom range is usable when both ends are dates, from ≤ to ≤ today and it spans at most 365 days. */
export function customOk(from: unknown, to: unknown, today: string): boolean {
  return validDay(from) && validDay(to) && from <= to && to <= today && spanDays(from, to) <= ANALYTICS_DAYS_MAX;
}

export function parseSection(segments: unknown): Section {
  const s = Array.isArray(segments) ? segments[1] : undefined;
  return (SECTIONS as readonly string[]).includes(String(s)) ? (s as Section) : "summary";
}

export function parseView(segments: unknown, params: Params, today = utcToday()): View {
  const from = one(params?.from);
  const to = one(params?.to);
  let range: ViewRange = { kind: "preset", days: ANALYTICS_DAYS_DEFAULT };
  if (customOk(from, to, today)) range = { kind: "custom", from: from as string, to: to as string };
  else {
    const m = /^(\d{1,3})d$/.exec(one(params?.range) ?? "");
    const n = m ? Number(m[1]) : NaN;
    if ((ANALYTICS_PRESETS as readonly number[]).includes(n)) range = { kind: "preset", days: n };
  }
  return { section: parseSection(segments), range, compare: one(params?.compare) !== "0" };
}

/** The BE query for a view (`days` or `from`/`to`, plus `compare`). */
export function backendQuery(view: Pick<View, "range" | "compare">): Record<string, string> {
  const q: Record<string, string> =
    view.range.kind === "preset" ? { days: String(view.range.days) } : { from: view.range.from, to: view.range.to };
  if (view.compare) q.compare = "1";
  return q;
}

/** The URL query that keeps a view (section aside). */
export function viewQuery(view: Pick<View, "range" | "compare">, extra: Record<string, string | undefined> = {}): string {
  const q = new URLSearchParams();
  if (view.range.kind === "preset") q.set("range", `${view.range.days}d`);
  else {
    q.set("from", view.range.from);
    q.set("to", view.range.to);
  }
  if (!view.compare) q.set("compare", "0");
  for (const [k, v] of Object.entries(extra)) if (v !== undefined && v !== "") q.set(k, v);
  return q.toString();
}

export function viewHref(section: Section, view: Pick<View, "range" | "compare">, extra?: Record<string, string | undefined>): string {
  return `/admin/analytics/${section}?${viewQuery(view, extra)}`;
}

/** How many days the view covers. */
export function viewDays(view: Pick<View, "range">): number {
  return view.range.kind === "preset" ? view.range.days : spanDays(view.range.from, view.range.to);
}

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
/** "26 Dec" from a UTC date. */
export function shortDay(day: string): string {
  const [, m, d] = day.split("-");
  return `${Number(d)} ${MONTHS[Number(m) - 1]}`;
}

/** "30 d", or "1 Nov – 30 Nov" for a custom range. */
export function rangeLabel(view: Pick<View, "range">): string {
  return view.range.kind === "preset" ? `${view.range.days} d` : `${shortDay(view.range.from)} – ${shortDay(view.range.to)}`;
}
