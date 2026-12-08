"use client";
import Link from "next/link";
import { ArrowRight, ChevronLeft, ChevronRight } from "lucide-react";
import type { Month } from "@/app/contracts/responses";
import { CardRefreshFailure, CardStatus, type CardLoad } from "./CardStatus";
import { DASH_COPY, dayCellLabel, monthTitle } from "./dashboardCopy";
import { DASH_CARD, DASH_CH, DASH_SM, HEAT_CLASS } from "./dashClasses";
import { monthWeeks } from "./monthGrid";

const NAV =
  "relative grid size-7 place-items-center rounded-lg text-th-ink-sub before:absolute before:-inset-2 before:content-[''] hover:bg-surface-sunken disabled:cursor-not-allowed disabled:opacity-45 focus-visible:[outline-style:solid] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus-ring";

const MT_B = "block text-th-ink-hd [font-family:var(--dash-mt-f)] [font-weight:var(--dash-mt-w)] [font-size:var(--dash-mt-s)] [line-height:var(--dash-mt-lh)]";
const MT_SPAN = "text-[11px] font-semibold leading-[14px] text-th-ink-sub";

interface MonthCardProps {
  /** "YYYY-MM" on screen. */
  month: string;
  currentMonth: string;
  /** Local "YYYY-MM-DD" (outlined; later days of the current month are dashed). */
  today: string;
  data: Month | undefined;
  load: CardLoad;
  onShow: (by: -1 | 1) => void;
  /** RD-5 (board 19) "See your month in review" (`/month?month=`); omitted (`/demo`), the link renders nothing. */
  reviewHref?: string;
}

/**
 * Board 18 "November so far" (replaces the heat map): previous/next month, a Sunday-first table of whole weeks with
 * the heat levels, today outlined, future days dashed, the legend, the month's three totals, and (Phase 5) the
 * month in review link (RD-5). The table is the accessible form: each day says "4 Dec: 4 done"; the squares are hidden.
 */
export default function MonthCard({ month, currentMonth, today, data, load, onShow, reviewHref }: MonthCardProps) {
  const weeks = monthWeeks(month, data?.month === month ? data.days : [], today);
  const shown = data?.month === month ? data : undefined;
  return (
    <section aria-labelledby="dash-month" className={`${DASH_CARD} ${DASH_SM} relative`}>
      <div className="flex items-center justify-between">
        <h2 id="dash-month" className={DASH_CH} aria-live="polite">{monthTitle(month, currentMonth)}</h2>
        <span className="flex items-center gap-2 text-[13px] font-bold">
          <button type="button" aria-label={DASH_COPY.month.previous} className={NAV} onClick={() => onShow(-1)}>
            <ChevronLeft aria-hidden="true" strokeWidth={2} className="size-4" />
          </button>
          <button type="button" aria-label={DASH_COPY.month.next} className={NAV} disabled={month >= currentMonth} onClick={() => onShow(1)}>
            <ChevronRight aria-hidden="true" strokeWidth={2} className="size-4" />
          </button>
        </span>
      </div>
      {!shown ? (
        // A month still loading (the previous one is kept as placeholder data) draws the skeleton, not that month.
        <CardStatus load={load.state.status === "error" ? load : { ...load, state: { status: "loading" } }} widget="this month" minHeight={220} />
      ) : (
        <>
          <table className="-my-[5px] mx-[-5px] w-[calc(100%+10px)] table-fixed border-separate border-spacing-[5px]">
            <caption className="sr-only">{monthTitle(month, currentMonth)}</caption>
            <thead>
              <tr>
                {DASH_COPY.month.weekdays.map((d, i) => (
                  <th key={i} scope="col" className="p-0 text-center text-[10px] font-bold leading-[14px] text-th-ink-sub">
                    <span aria-hidden="true">{d}</span>
                    <span className="sr-only">{DASH_COPY.month.weekdayNames[i]}</span>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {weeks.map((week, w) => (
                <tr key={w}>
                  {week.map((cell, i) => (
                    <td key={i} className="p-0">
                      {cell && (
                        <>
                          <div
                            aria-hidden="true"
                            className={[
                              "grid aspect-square place-items-center rounded-[var(--dash-heat-r)] text-[11px] font-bold",
                              cell.future ? "border border-dashed border-th-edge bg-transparent text-th-ink-sub" : HEAT_CLASS[cell.level],
                              cell.today ? "shadow-[0_0_0_2px_var(--txt-hd)]" : "",
                            ].join(" ")}
                          >
                            {cell.day}
                          </div>
                          <span className="sr-only">
                            {cell.future ? dayCellLabel(cell.date, 0).split(":")[0] : dayCellLabel(cell.date, cell.count)}
                            {cell.today ? ", today" : ""}
                          </span>
                        </>
                      )}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
          <div aria-hidden="true" className="flex items-center justify-end gap-1 text-[11px] text-th-ink-sub">
            {DASH_COPY.month.less}
            {HEAT_CLASS.map((c, i) => (
              <span key={i} className={`size-3 rounded-[3px] ${c}`} />
            ))}
            {DASH_COPY.month.more}
          </div>
          <div className="grid grid-cols-3 gap-1.5 border-t border-solid border-th-edge pt-2.5">
            <div><b className={MT_B}>{shown.total}</b><span className={MT_SPAN}>{DASH_COPY.month.tasksDone}</span></div>
            <div><b className={MT_B}>{shown.activeDays}</b><span className={MT_SPAN}>{DASH_COPY.month.activeDays}</span></div>
            <div><b className={MT_B}>{shown.bestDay ? shown.bestDay.count : "—"}</b><span className={MT_SPAN}>{DASH_COPY.month.bestDay}</span></div>
          </div>
          {reviewHref ? (
            <Link
              href={reviewHref}
              className="inline-flex min-h-9 items-center gap-1.5 self-start rounded-sm text-[13px] font-extrabold text-accent-text no-underline focus-visible:[outline-style:solid] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus-ring"
            >
              {DASH_COPY.month.review}
              <ArrowRight aria-hidden="true" strokeWidth={2} className="size-4" />
            </Link>
          ) : null}
        </>
      )}
      <CardRefreshFailure load={load} widget="this month" />
    </section>
  );
}
