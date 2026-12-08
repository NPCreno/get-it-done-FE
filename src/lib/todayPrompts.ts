/**
 * RD-5 (plan 57b §2 "Evening prompt", §4 "First visit of the month"): which card Today shows above the stats row.
 * Pure, with storage passed in. Neither card is drawn on board 19; both are "a small card, not a modal".
 *
 * - Evening: after 18:00 local, with something planned today, once per local day on this device
 *   (`localStorage` `gid_wrap_prompt` = the local date; opening the dialog or dismissing the card sets it).
 * - Month: `monthReviewSeen` (per account) isn't the current month and the previous month has finished tasks.
 * - Both qualify: the month card wins.
 */

export const WRAP_PROMPT_KEY = "gid_wrap_prompt";
export const EVENING_FROM_HOUR = 18;

export interface PromptStorage {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

export function eveningPromptDue(input: { hour: number; plannedCount: number; today: string; seenDate: string | null }): boolean {
  return input.hour >= EVENING_FROM_HOUR && input.plannedCount > 0 && input.seenDate !== input.today;
}

/** Whether to ask for the previous month at all: only once the preferences are known and say "not seen". */
export function monthReviewUnseen(monthReviewSeen: string | null | undefined, currentMonth: string): boolean {
  return monthReviewSeen !== undefined && monthReviewSeen !== currentMonth;
}

export function monthCardDue(input: { monthReviewSeen: string | null | undefined; currentMonth: string; previousTotal: number | undefined }): boolean {
  return monthReviewUnseen(input.monthReviewSeen, input.currentMonth) && (input.previousTotal ?? 0) > 0;
}

export type TodayPrompt = "month" | "evening" | null;

export function pickPrompt(month: boolean, evening: boolean): TodayPrompt {
  if (month) return "month";
  return evening ? "evening" : null;
}

/** The local date the evening prompt was last seen on; storage that throws reads as "seen today" (never nag). */
export function readWrapPromptSeen(storage: PromptStorage | null | undefined, today: string): string | null {
  if (!storage) return today;
  try {
    return storage.getItem(WRAP_PROMPT_KEY);
  } catch {
    return today;
  }
}

export function markWrapPromptSeen(storage: PromptStorage | null | undefined, today: string): void {
  try {
    storage?.setItem(WRAP_PROMPT_KEY, today);
  } catch {
    /* storage unavailable: nothing to remember */
  }
}

/**
 * Development only: `?hour=19` on Today pretends it is that local hour, to see the evening prompt before 18:00
 * (plan 57b §9). Never in a production build.
 */
export function devHourOverride(search: string, isProduction: boolean): number | null {
  if (isProduction) return null;
  const raw = new URLSearchParams(search).get("hour");
  if (raw === null || !/^\d{1,2}$/.test(raw)) return null;
  const hour = Number(raw);
  return hour <= 23 ? hour : null;
}
