/**
 * RD-5 (plan 57b §3): `/month?month=YYYY-MM` ("My month"). The default is the current month; an invalid month, or
 * a future one, is replaced by the current month. `?from=prompt` (the month card's "See it") shows
 * "Start <next month>" on the previous month only.
 */

export const MONTH_ROUTE = "/month";

const MONTH_RE = /^\d{4}-(0[1-9]|1[0-2])$/;

/** The month card's and the dashboard's link. */
export function monthReviewHref(month: string, fromPrompt = false): string {
  return `${MONTH_ROUTE}?month=${month}${fromPrompt ? "&from=prompt" : ""}`;
}

/** What `?month=` asks for: the month to show, and whether the URL must be replaced (invalid or future). */
export function resolveReviewMonth(raw: string | null | undefined, currentMonth: string): { month: string; replace: boolean } {
  if (raw === null || raw === undefined) return { month: currentMonth, replace: false };
  if (!MONTH_RE.test(raw) || raw > currentMonth) return { month: currentMonth, replace: true };
  return { month: raw, replace: false };
}

/** "Start <next month>" shows only when opened from the month card, for the month before the current one. */
export function showStartNext(fromParam: string | null | undefined, month: string, previousMonth: string): boolean {
  return fromParam === "prompt" && month === previousMonth;
}
