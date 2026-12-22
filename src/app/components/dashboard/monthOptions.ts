import { monthLabel } from "./dashboardCopy";

export type MonthOption = { value: string; label: string };

/**
 * UX-07: the Task Distribution select's months ("1".."12"), in order. With `withData` (the months of the year whose
 * distribution has a count) it lists only those, plus the selected month, so the select always shows its value (the
 * current month by default, which then reads "No data yet"). Until those months load, or if they fail, it lists the
 * year's months so far, as before. Never a month after the current one.
 */
export function monthOptions(withData: readonly number[] | undefined, selected: string, now = new Date()): MonthOption[] {
  const year = now.getFullYear();
  const last = now.getMonth() + 1;
  const all = Array.from({ length: last }, (_, i) => i + 1);
  const keep = withData ? new Set<number>([...withData, Number(selected)]) : null;
  return all
    .filter((m) => !keep || keep.has(m))
    .map((m) => ({ value: String(m), label: monthLabel(`${year}-${String(m).padStart(2, "0")}`) }));
}
