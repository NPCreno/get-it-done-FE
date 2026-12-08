import { daysInMonth } from "@/app/components/dashboard/monthGrid";

/**
 * RD-5 "Every day you showed up" (board 19): whole weeks, MONDAY first (board 18's dashboard card is Sunday first;
 * each copies its own board). Days outside the month, and the days after today in the current month, are blank.
 * Levels follow board 19's renderVals: 0 → lv0, 1–2 → lv1, 3–4 → lv2, 5–6 → lv3, 7 or more → lv4.
 */

export type ReviewLevel = 0 | 1 | 2 | 3 | 4;

export interface ReviewCell {
  /** "YYYY-MM-DD" */
  date: string;
  day: number;
  count: number;
  level: ReviewLevel;
}

export type ReviewWeek = (ReviewCell | null)[];

export function reviewLevel(count: number): ReviewLevel {
  if (count <= 0) return 0;
  if (count <= 2) return 1;
  if (count <= 4) return 2;
  if (count <= 6) return 3;
  return 4;
}

const pad = (n: number) => String(n).padStart(2, "0");

/** Blank slots before the 1st when the week starts on Monday (0 for a Monday, 6 for a Sunday). */
export function mondayLead(month: string): number {
  const [y, m] = month.split("-").map(Number);
  return (new Date(Date.UTC(y, m - 1, 1)).getUTCDay() + 6) % 7;
}

/** The month as Monday-first weeks. `days` lists only days with a count; `today` is the local "YYYY-MM-DD". */
export function reviewWeeks(month: string, days: { date: string; count: number }[], today: string): ReviewWeek[] {
  const counts = new Map(days.map((d) => [d.date, d.count]));
  const slots: (ReviewCell | null)[] = Array.from({ length: mondayLead(month) }, () => null);
  const total = daysInMonth(month);
  for (let day = 1; day <= total; day++) {
    const date = `${month}-${pad(day)}`;
    if (date > today) {
      slots.push(null);
      continue;
    }
    const count = counts.get(date) ?? 0;
    slots.push({ date, day, count, level: reviewLevel(count) });
  }
  while (slots.length % 7 !== 0) slots.push(null);
  const weeks: ReviewWeek[] = [];
  for (let i = 0; i < slots.length; i += 7) weeks.push(slots.slice(i, i + 7));
  return weeks;
}
