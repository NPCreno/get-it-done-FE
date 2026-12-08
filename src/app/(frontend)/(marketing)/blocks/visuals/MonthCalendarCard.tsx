import { MK } from "../../mkClasses";

/** Board 21's fixed counts for November, after 6 blank cells (a Monday-first month starting on a Sunday). */
export const MONTH_COUNTS = [2, 0, 3, 4, 2, 5, 1, 3, 4, 2, 6, 3, 9, 2, 0, 3, 4, 5, 2, 3, 4, 1, 3, 2, 5, 3, 2, 4, 0, 3] as const;
export const MONTH_BLANKS = 6;

/** Board 21's levels: 0, ≤2, ≤4, ≤6, more. */
export function calendarLevel(n: number): 0 | 1 | 2 | 3 | 4 {
  if (n === 0) return 0;
  if (n <= 2) return 1;
  if (n <= 4) return 2;
  if (n <= 6) return 3;
  return 4;
}

const LEVEL_CLASS = [
  "bg-surface-sunken",
  "bg-[color-mix(in_srgb,var(--accent-fill)_25%,var(--surface-raised))]",
  "bg-[color-mix(in_srgb,var(--accent-fill)_50%,var(--surface-raised))]",
  "bg-[color-mix(in_srgb,var(--accent-fill)_78%,var(--surface-raised))]",
  "bg-accent-fill",
] as const;

export function MonthCalendarCard({ stats }: { stats: { value: string; label: string }[] }) {
  return (
    <div className={MK.card}>
      <div className="flex items-baseline justify-between">
        <p className="font-head text-[30px] font-normal leading-[32px] tracking-[-.01em]">
          November, <em className={MK.em}>in review</em>
        </p>
      </div>
      <div className="grid grid-cols-7 gap-1.5" aria-hidden="true">
        {Array.from({ length: MONTH_BLANKS }, (_, i) => (
          <span key={`b${i}`} className="aspect-square rounded-full" />
        ))}
        {MONTH_COUNTS.map((n, i) => (
          <span key={i} data-level={calendarLevel(n)} className={`aspect-square rounded-full ${LEVEL_CLASS[calendarLevel(n)]}`} />
        ))}
      </div>
      <div className="grid grid-cols-3 gap-2">
        {stats.map((s) => (
          <div key={s.label} className="rounded-2xl bg-surface p-3">
            <b className="block font-head text-[30px] font-normal leading-[32px]">{s.value}</b>
            <span className="text-[12px] font-bold leading-4 text-secondary">{s.label}</span>
          </div>
        ))}
      </div>
    </div>
  );
}
