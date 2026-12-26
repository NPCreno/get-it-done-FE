/** ANL-01: display helpers for the admin analytics pages (pure). */
import { rangeLabel, shortDay, type View } from "./view";

export const SMALL = "<5";

export function num(n: number | null | undefined): string {
  return n === null || n === undefined ? "–" : n.toLocaleString("en-US");
}

/** A share as a percent; `small` shows "<5" (a group of 1–4 people). */
export function pct(share: number | null | undefined, small = false): string {
  if (small) return SMALL;
  return share === null || share === undefined ? "–" : `${Math.round(share * 100)}%`;
}

export function bytes(n: number): string {
  if (n < 1024) return `${n} B`;
  const units = ["KB", "MB", "GB", "TB"];
  let v = n / 1024;
  let i = 0;
  while (v >= 1024 && i < units.length - 1) {
    v /= 1024;
    i++;
  }
  return `${v < 10 ? v.toFixed(1) : Math.round(v)} ${units[i]}`;
}

export function duration(ms: number): string {
  return ms < 1000 ? `${ms} ms` : ms < 60_000 ? `${Math.round(ms / 1000)} s` : `${Math.round(ms / 60_000)} min`;
}

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
/** "26 Dec, 09:40 UTC". */
export function timeUtc(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "–";
  const hh = String(d.getUTCHours()).padStart(2, "0");
  const mm = String(d.getUTCMinutes()).padStart(2, "0");
  return `${d.getUTCDate()} ${MONTHS[d.getUTCMonth()]}, ${hh}:${mm} UTC`;
}

export { shortDay };

/** "30 d" / "1 Nov – 30 Nov" for KPI labels. */
export const rangeShort = (view: Pick<View, "range">) => rangeLabel(view);

/** A KPI's change: ▲/▼ with text (never colour alone); `good` picks the chip colour. */
export interface Delta {
  text: string;
  dir: "up" | "down" | "flat";
  good: boolean;
  label: string;
}

function make(diff: number, text: string, upIsGood: boolean, unit: string): Delta {
  const dir = diff > 0 ? "up" : diff < 0 ? "down" : "flat";
  const good = dir === "flat" ? true : (dir === "up") === upIsGood;
  const arrow = dir === "up" ? "▲" : dir === "down" ? "▼" : "";
  const word = dir === "up" ? "up" : dir === "down" ? "down" : "no change";
  return {
    text: dir === "flat" ? "0" : `${arrow} ${text}`,
    dir,
    good,
    label: dir === "flat" ? "No change from the previous period" : `${word} ${text}${unit} from the previous period`,
  };
}

/** Percent change of a count. Null when either side is missing; "new" from 0. */
export function changePct(cur: number | null | undefined, prev: number | null | undefined, upIsGood = true): Delta | null {
  if (cur === null || cur === undefined || prev === null || prev === undefined) return null;
  if (prev === 0) return cur === 0 ? make(0, "0", upIsGood, "") : { ...make(1, "new", upIsGood, ""), label: "new since the previous period" };
  const p = Math.round(((cur - prev) / prev) * 100);
  return make(p, `${Math.abs(p)}%`, upIsGood, "");
}

/** Change of a share in percentage points. */
export function changePts(cur: number | null | undefined, prev: number | null | undefined, upIsGood = true): Delta | null {
  if (cur === null || cur === undefined || prev === null || prev === undefined) return null;
  const p = Math.round((cur - prev) * 100);
  return make(p, `${Math.abs(p)} pt${Math.abs(p) === 1 ? "" : "s"}`, upIsGood, "");
}

/** Change of a small count, as a number. */
export function changeAbs(cur: number | null | undefined, prev: number | null | undefined, upIsGood = true): Delta | null {
  if (cur === null || cur === undefined || prev === null || prev === undefined) return null;
  return make(cur - prev, String(Math.abs(cur - prev)), upIsGood, "");
}

export function sum(xs: (number | null | undefined)[]): number | null {
  const v = xs.filter((x): x is number => typeof x === "number");
  return v.length === 0 ? null : v.reduce((a, b) => a + b, 0);
}

export function avg(xs: (number | null | undefined)[]): number | null {
  const v = xs.filter((x): x is number => typeof x === "number");
  if (v.length === 0) return null;
  const m = v.reduce((a, b) => a + b, 0) / v.length;
  // One decimal under 10 (1.4 signups a day), whole numbers above.
  return m < 10 ? Math.round(m * 10) / 10 : Math.round(m);
}

/** Days of a series grouped into Monday-start weeks (UTC), summed. */
export function byWeek<T extends { date: string }>(rows: T[], value: (r: T) => number | null): { date: string; value: number | null }[] {
  const out = new Map<string, number | null>();
  for (const r of rows) {
    const d = new Date(`${r.date}T00:00:00Z`);
    const monday = new Date(d.getTime() - ((d.getUTCDay() + 6) % 7) * 86_400_000).toISOString().slice(0, 10);
    const v = value(r);
    const cur = out.get(monday);
    out.set(monday, v === null ? (cur ?? null) : (cur ?? 0) + v);
  }
  return [...out.entries()].map(([date, value]) => ({ date, value }));
}

export const FEATURE_LABELS: Record<string, string> = {
  bulletin: "Bulletin",
  legacy: "Legacy dashboard",
  boards: "Boards",
  repeating: "Repeating tasks",
  pomodoro: "Pomodoro",
  search: "Search",
};
export const METHOD_LABELS: Record<string, string> = { email: "Email", google: "Google", discord: "Discord", facebook: "Facebook" };
export const EMAIL_LABELS: Record<string, string> = { verify: "Verification", reset: "Password reset" };
export const CATEGORY_LABELS: Record<string, string> = { bug: "Bug", idea: "Idea", other: "Other" };
