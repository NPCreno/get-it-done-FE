/**
 * R6 "November so far" (board 18): whole weeks, Sunday first, days outside the month blank. Heat levels follow the
 * board's renderVals: 0 → l0, 1 → l1, 2 → l2, 3 → l3, 4 or more → l4.
 */

export type HeatLevel = 0 | 1 | 2 | 3 | 4;

export interface MonthCell {
  /** "YYYY-MM-DD" */
  date: string;
  day: number;
  count: number;
  level: HeatLevel;
  today: boolean;
  /** After today in the current month (drawn dashed, no level). */
  future: boolean;
}

/** A week: seven slots, null outside the month. */
export type MonthWeek = (MonthCell | null)[];

export function heatLevel(count: number): HeatLevel {
  if (count <= 0) return 0;
  return count >= 4 ? 4 : (count as HeatLevel);
}

const pad = (n: number) => String(n).padStart(2, "0");

/** Days in "YYYY-MM". */
export function daysInMonth(month: string): number {
  const [y, m] = month.split("-").map(Number);
  return new Date(Date.UTC(y, m, 0)).getUTCDate();
}

/** The weekday (0 = Sunday) of the 1st of "YYYY-MM". */
export function firstWeekday(month: string): number {
  const [y, m] = month.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, 1)).getUTCDay();
}

/**
 * The month as weeks. `days` lists only days with a count (the BE's shape); `today` is the local "YYYY-MM-DD".
 */
export function monthWeeks(month: string, days: { date: string; count: number }[], today: string): MonthWeek[] {
  const counts = new Map(days.map((d) => [d.date, d.count]));
  const lead = firstWeekday(month);
  const total = daysInMonth(month);
  const slots: (MonthCell | null)[] = Array.from({ length: lead }, () => null);
  for (let day = 1; day <= total; day++) {
    const date = `${month}-${pad(day)}`;
    const count = counts.get(date) ?? 0;
    const future = date > today;
    slots.push({ date, day, count, level: future ? 0 : heatLevel(count), today: date === today, future });
  }
  while (slots.length % 7 !== 0) slots.push(null);
  const weeks: MonthWeek[] = [];
  for (let i = 0; i < slots.length; i += 7) weeks.push(slots.slice(i, i + 7));
  return weeks;
}
