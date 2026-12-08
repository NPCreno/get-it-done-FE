import type { ReviewMonth, ReviewProject } from "@/app/contracts/responses";
import { monthLabel } from "@/app/components/dashboard/dashboardCopy";

/**
 * RD-5 (board 19 "Month in review", plan 57b §3–§4): every string "My month" and the month card draw, word for word,
 * and the pure rules that pick one. Pinned by `month/__tests__/monthReviewCopy.test.ts`.
 */

export const MONTH_REVIEW_COPY = {
  nav: "My month",
  previous: "Previous month",
  next: "Next month",
  tail: "Here's where it all went.",
  tasksDone: "tasks done",
  longestStreak: "longest streak",
  bestDay: "on your best day",
  calendar: "Every day you showed up",
  weekdays: ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"],
  weekdayNames: ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"],
  less: "Less",
  more: "More",
  effort: "Where your effort went",
  otherProjects: "Other projects",
  noProject: "No project",
  untitled: "Untitled project",
  effortEmpty: "No finished tasks this month.",
  card: {
    body: "See what you finished last month.",
    action: "See it",
    dismiss: "Dismiss",
    /** Fixed copy for a failed save: the BE's 400 text (array or string) is never shown. */
    saveFailed: "Couldn't save that. Try again.",
  },
} as const;

/** How many projects "Where your effort went" lists before "Other projects". */
export const EFFORT_MAX_PROJECTS = 5;

/** "Start December" (the month after `month`). */
export function startNextLabel(nextMonth: string): string {
  return `Start ${monthLabel(nextMonth)}`;
}

/** "Earned in November". */
export function earnedHeading(month: string): string {
  return `Earned in ${monthLabel(month)}`;
}

/** The month card's title: "November, in review." */
export function monthCardTitle(month: string): string {
  return `${monthLabel(month)}, in review.`;
}

/**
 * The page title in three parts (the middle one is emphasised): "November, *in review*." for a past month,
 * "November 2025, *in review*." in another year, "December, *so far*." for the current month.
 */
export function reviewTitle(month: string, currentMonth: string): { lead: string; em: string; tail: string } {
  const year = month.slice(0, 4) === currentMonth.slice(0, 4) ? "" : ` ${month.slice(0, 4)}`;
  return { lead: `${monthLabel(month)}${year}, `, em: month === currentMonth ? "so far" : "in review", tail: "." };
}

/** The subtitle from the difference with the previous month. */
export function reviewSubtitle(total: number, previous: { month: string; total: number }): string {
  const tail = MONTH_REVIEW_COPY.tail;
  if (previous.total <= 0) return tail;
  const name = monthLabel(previous.month);
  const diff = total - previous.total;
  if (diff > 0) return `+${diff} ${diff === 1 ? "task" : "tasks"} more than ${name}. ${tail}`;
  if (diff < 0) return `A quieter month than ${name}. ${tail}`;
  return `Just like ${name}. ${tail}`;
}

/** "active days out of 30". */
export function activeDaysLabel(daysInMonth: number): string {
  return `active days out of ${daysInMonth}`;
}

/** "12 days" / "1 day". */
export function runValue(n: number): string {
  return `${n} ${n === 1 ? "day" : "days"}`;
}

const SHORT_WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"] as const;

/** The best-day box: "9" / "on your best day, Fri 13", or "—" / "on your best day" when there is none. */
export function bestDayBox(bestDay: ReviewMonth["bestDay"]): { value: string; label: string } {
  if (!bestDay) return { value: "—", label: MONTH_REVIEW_COPY.bestDay };
  const [y, m, d] = bestDay.date.split("-").map(Number);
  const weekday = SHORT_WEEKDAYS[new Date(Date.UTC(y, m - 1, d)).getUTCDay()];
  return { value: String(bestDay.count), label: `${MONTH_REVIEW_COPY.bestDay}, ${weekday} ${d}` };
}

export interface EffortRow {
  key: string;
  name: string;
  count: number;
  /** The bar's width, 0–100, against the largest count shown. */
  pct: number;
}

/**
 * "Where your effort went": up to five projects (largest first, as the BE sends them), then "Other projects" (the
 * rest, summed) when there are more, then "No project" last when above 0. Bars are sized against the largest row.
 */
export function effortRows(projects: ReviewProject[]): EffortRow[] {
  const named = projects.filter((p) => p.project_id !== null && p.count > 0).sort((a, b) => b.count - a.count);
  const none = projects.filter((p) => p.project_id === null).reduce((n, p) => n + p.count, 0);
  const rows: Omit<EffortRow, "pct">[] = named.slice(0, EFFORT_MAX_PROJECTS).map((p) => ({
    key: p.project_id as string,
    name: p.name ?? MONTH_REVIEW_COPY.untitled,
    count: p.count,
  }));
  const rest = named.slice(EFFORT_MAX_PROJECTS).reduce((n, p) => n + p.count, 0);
  if (rest > 0) rows.push({ key: "other", name: MONTH_REVIEW_COPY.otherProjects, count: rest });
  if (none > 0) rows.push({ key: "none", name: MONTH_REVIEW_COPY.noProject, count: none });
  const max = Math.max(0, ...rows.map((r) => r.count));
  return rows.map((r) => ({ ...r, pct: max > 0 ? Math.round((r.count / max) * 100) : 0 }));
}

/** A day cell's words for screen readers: "13 Nov: 9 done". */
export function reviewDayLabel(date: string, count: number): string {
  return `${Number(date.slice(8, 10))} ${monthLabel(date).slice(0, 3)}: ${count} done`;
}
