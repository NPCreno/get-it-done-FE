import { localParts } from "@/lib/whenLabel";
import { DAY_MS, dateOnly, iso, utcDay, type Clock } from "./clock";
import { inWindow } from "./crud";
import type { DemoStore, TaskRow } from "./store";

/**
 * Demo-only analytics, simplified on purpose (they are NOT the backend's rules):
 * - A completion counts on the UTC day its status became Complete (`completedAt`).
 * - Summary window: same rule as the task list (`inWindow`); `pending_tasks` is exactly
 *   Pending; `complete_tasks` is all-time completed.
 * - Overdue is not a status rewrite: a Pending task due before the window start is listed.
 * - Streak: consecutive UTC days with at least one completion, ending today if there is
 *   one today, otherwise yesterday (a port of the backend's computeStreak, demo-only).
 * - Boundaries are inclusive on both ends; months are UTC.
 * - Distribution: tasks completed in the month, per existing project, ordered by project
 *   creation, zero-count projects included.
 * - RD-5: today's `leftToday` (due today, not done). The month in review is not in /demo (Today only).
 * - R6 (today, month, streak): days are local to the request's `tz`, like the BE (R6a §0). "Planned today" is the
 *   BE's rule: due today or completed today, counted once. Streak milestones are the demo's own
 *   (`DEMO_STREAK_MILESTONES`, with 5 so the demo shows board 18's "New: 5-day streak." note); the BE's come from
 *   its notification rules.
 */

const completions = (store: DemoStore): TaskRow[] =>
  store.tasks.filter((t) => t.status === "Complete" && t.completedAt !== null);

export function dashboardSummary(store: DemoStore, start: number, end: number) {
  const inside = store.tasks.filter((t) => inWindow(t, start, end));
  return {
    all_tasks: inside.length,
    pending_tasks: inside.filter((t) => t.status === "Pending").length,
    complete_tasks: store.tasks.filter((t) => t.status === "Complete").length,
    all_projects: store.projects.length,
  };
}

const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

/** One point per UTC day from `startDay` to `endDay` (both `YYYY-MM-DD`), inclusive. */
export function completionTrend(store: DemoStore, startDay: number, endDay: number) {
  const days = new Map<string, number>();
  for (const t of completions(store)) days.set(dateOnly(t.completedAt!), (days.get(dateOnly(t.completedAt!)) ?? 0) + 1);
  const out: { date: string; day: string; completed: number }[] = [];
  for (let d = utcDay(startDay); d <= utcDay(endDay); d += DAY_MS) {
    out.push({ date: dateOnly(d), day: WEEKDAYS[new Date(d).getUTCDay()], completed: days.get(dateOnly(d)) ?? 0 });
  }
  return out;
}

const monthRange = (month: number, year: number) => ({
  start: Date.UTC(year, month - 1, 1),
  end: Date.UTC(year, month, 1), // exclusive
});

export function distribution(store: DemoStore, month: number, year: number) {
  const { start, end } = monthRange(month, year);
  const done = completions(store).filter((t) => t.completedAt! >= start && t.completedAt! < end);
  return [...store.projects]
    .sort((a, b) => a.createdAt - b.createdAt || a.id - b.id)
    .map((p) => ({
      title: p.title,
      value: done.filter((t) => t.project_id === p.project_id).length,
      fill: p.color,
    }));
}

/** UX-07: the months (1-12) of `year` whose distribution has a count. */
export function distributionMonths(store: DemoStore, year: number): number[] {
  return Array.from({ length: 12 }, (_, i) => i + 1).filter((m) => distribution(store, m, year).some((d) => d.value > 0));
}

/** The demo's streak milestones (the BE reads its own from notification.rules.json). */
export const DEMO_STREAK_MILESTONES = [1, 3, 5, 7, 14, 30] as const;

/** `YYYY-MM-DD` of `ms` in `tz`. */
export function localDate(ms: number, tz: string): string {
  const p = localParts(new Date(ms), tz);
  return `${p.year}-${String(p.month).padStart(2, "0")}-${String(p.day).padStart(2, "0")}`;
}

/** Days since the epoch of `ms`'s calendar date in `tz`. */
const localDayIndex = (ms: number, tz: string): number => localParts(new Date(ms), tz).dayIndex;

/** Every run of consecutive local days with a completion, as [last day index, length]. */
function runsOf(store: DemoStore, tz: string): Map<number, number> {
  const days = [...new Set(completions(store).map((t) => localDayIndex(t.completedAt!, tz)))].sort((a, b) => a - b);
  const runs = new Map<number, number>();
  let len = 0;
  days.forEach((d, i) => {
    len = i > 0 && days[i - 1] === d - 1 ? len + 1 : 1;
    if (days[i + 1] !== d + 1) runs.set(d, len);
  });
  return runs;
}

export function streak(store: DemoStore, clock: Clock, tz = "UTC") {
  const runs = runsOf(store, tz);
  const today = localDayIndex(clock.now(), tz);
  const count = runs.get(today) ?? runs.get(today - 1) ?? 0;
  const longest = Math.max(0, ...runs.values());
  const doneToday = runs.has(today);
  return {
    count,
    longest,
    isLongest: count > 0 && count >= longest,
    // The demo awards a milestone the day the run reaches it.
    newMilestoneToday: doneToday && (DEMO_STREAK_MILESTONES as readonly number[]).includes(count),
    nextMilestone: DEMO_STREAK_MILESTONES.find((m) => m > count) ?? null,
  };
}

/** R6 §2a: done today in `tz` (newest first) and planned today (due today or done today, counted once). */
export function today(store: DemoStore, clock: Clock, tz = "UTC") {
  const day = localDayIndex(clock.now(), tz);
  const isToday = (ms: number | null) => ms !== null && localDayIndex(ms, tz) === day;
  const done = completions(store)
    .filter((t) => isToday(t.completedAt))
    .sort((a, b) => b.completedAt! - a.completedAt! || b.id - a.id);
  const planned = store.tasks.filter((t) => (t.status === "Complete" && isToday(t.completedAt)) || isToday(t.due));
  // RD-5 (BE RD-5a §1): due today and not done, by due date then title; `recurring` when it has a template.
  const left = store.tasks
    .filter((t) => t.status !== "Complete" && isToday(t.due))
    .sort((a, b) => a.due! - b.due! || a.title.localeCompare(b.title));
  return {
    date: localDate(clock.now(), tz),
    doneToday: done.map((t) => ({ task_id: t.task_id, title: t.title, completedAt: iso(t.completedAt!) })),
    doneCount: done.length,
    plannedCount: planned.length,
    leftToday: left.map((t) => ({ task_id: t.task_id, title: t.title, due_date: iso(t.due!), recurring: t.template_id !== null })),
  };
}

/** R6 §2b: per local day of `month` ("YYYY-MM") in `tz`: only days with a count, totals and the best day. */
export function month(store: DemoStore, monthKey: string, tz = "UTC") {
  const counts = new Map<string, number>();
  for (const t of completions(store)) {
    const d = localDate(t.completedAt!, tz);
    if (d.startsWith(`${monthKey}-`)) counts.set(d, (counts.get(d) ?? 0) + 1);
  }
  const days = [...counts.entries()].sort(([a], [b]) => (a < b ? -1 : 1)).map(([date, count]) => ({ date, count }));
  // The highest count; on a tie, the earliest date (days are sorted).
  const bestDay = days.reduce<{ date: string; count: number } | null>((b, d) => (!b || d.count > b.count ? d : b), null);
  return { month: monthKey, days, total: days.reduce((n, d) => n + d.count, 0), activeDays: days.length, bestDay };
}
