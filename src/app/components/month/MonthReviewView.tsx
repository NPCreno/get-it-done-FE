"use client";
import { useEffect } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Award, ChevronLeft, ChevronRight } from "lucide-react";
import LoadError from "@/app/components/LoadError";
import LoadingPage from "@/app/components/loader";
import { PAGE_IN_CLASS } from "@/app/components/loaderClasses";
import { longDateLabel } from "@/app/components/dashboard/wrapCopy";
import type { ReviewMonth } from "@/app/contracts/responses";
import { useFirstLoad, usePageIn, usePresence } from "@/hooks/usePresence";
import { shiftMonth } from "@/lib/localDay";
import { loadStateOf } from "@/lib/query/loadState";
import { never } from "@/lib/query/emptiness";
import { useLocalDate, useReviewMonth } from "@/lib/query/queries";
import { browserTimeZone } from "@/lib/whenLabel";
import { cn } from "@/lib/utils";
import {
  MONTH_REVIEW_COPY,
  activeDaysLabel,
  bestDayBox,
  earnedHeading,
  effortRows,
  reviewDayLabel,
  reviewSubtitle,
  reviewTitle,
  runValue,
  startNextLabel,
} from "./monthReviewCopy";
import { reviewWeeks, type ReviewLevel } from "./monthReviewGrid";
import { MONTH_ROUTE, monthReviewHref, resolveReviewMonth, showStartNext } from "./monthReviewRoute";

/*
 * RD-5 "My month" (board 19 "Month in review", plan 57b §3). Every value is board 19's CSS through the theme
 * tokens (`.mr`, `.big4`, `.bx`, `.two`, `.panel`, `.cal`, `.proj`, `.bdg`). The board's frame is 1200 wide; here
 * the content is the shell's 1040 box. Below 900 px it is one column; below 600 the four boxes go 2 × 2.
 */

const FOCUS = "focus-visible:[outline-style:solid] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus-ring";

export const MONTH_CLASSES = {
  root: "flex flex-col gap-7 text-[15px] font-medium leading-[23px] text-th-ink [font-family:var(--f-body)]",
  top: "flex flex-col gap-5 min-[600px]:flex-row min-[600px]:items-end min-[600px]:justify-between min-[600px]:gap-6",
  date: "text-[13px] font-extrabold uppercase leading-[18px] tracking-[.08em] text-th-ink2",
  title:
    "[font-family:var(--f-head)] [font-weight:var(--w-head)] [font-size:calc(40px*var(--big))] leading-[1.05] [letter-spacing:var(--ls-head)] outline-none",
  em: "text-th-acc-t [font-style:var(--mr-em-style)]",
  primary: cn(
    "inline-flex min-h-12 items-center justify-center gap-2 whitespace-nowrap rounded-[var(--r-ctl)] bg-th-acc px-5",
    "text-[15px] font-bold leading-none text-th-on-acc no-underline [font-family:var(--f-body)] hover:brightness-95",
    FOCUS
  ),
  nav: cn(
    "grid size-12 shrink-0 place-items-center rounded-[var(--r-ctl)] border border-solid border-th-strong bg-th-card text-th-ink",
    "hover:bg-th-page disabled:cursor-not-allowed disabled:opacity-45 [&_svg]:size-5",
    FOCUS
  ),
  big4: "grid grid-cols-2 gap-3.5 min-[600px]:grid-cols-4",
  box: "flex flex-col gap-1 rounded-[var(--r-card)] border border-solid border-th-line bg-th-card p-5",
  hot: "flex flex-col gap-1 rounded-[var(--r-card)] border border-solid border-th-hi bg-th-hi p-5 text-th-on-hi",
  boxValue:
    "[font-family:var(--f-head)] [font-weight:var(--w-head)] [font-size:calc(44px*var(--big))] leading-none tracking-[-.03em]",
  boxLabel: "text-sm font-semibold leading-5 text-th-ink2",
  hotLabel: "text-sm font-semibold leading-5 text-th-mr-on-hot-sub",
  two: "grid grid-cols-1 gap-3.5 min-[900px]:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)]",
  panel: "flex flex-col gap-4 rounded-[var(--r-card)] border border-solid border-th-line bg-th-card p-[22px]",
  panelHeading:
    "[font-family:var(--f-head)] [font-weight:var(--w-head)] [font-size:calc(20px*var(--big))] leading-[1.1] [letter-spacing:var(--ls-head)]",
  cal: "grid grid-cols-7 gap-1.5",
  weekday: "text-center text-[11px] font-extrabold leading-[14px] text-th-ink2",
  day: "grid aspect-[1.25] place-items-center rounded-[var(--mr-day-r)] text-xs font-extrabold",
  legend: "flex items-center gap-1.5 text-xs font-bold text-th-ink2",
  legendSwatch: "size-3.5 rounded",
  effortRow: "grid grid-cols-[minmax(0,1fr)_40px] items-center gap-x-3 gap-y-1 py-1.5",
  effortBar: "col-span-2 h-2 overflow-hidden rounded-full bg-th-page",
  badge: "flex items-center gap-2.5 rounded-full bg-th-acc-sub py-2.5 pl-2.5 pr-3.5 text-sm font-bold",
  badgeIcon: "grid size-[30px] place-items-center rounded-full bg-th-acc text-th-on-acc",
} as const;

/** lv0–lv4: the fill and the day number's ink (themeContrast "RD-5"). */
export const LEVEL_CLASS: Record<ReviewLevel, string> = {
  0: "bg-th-page text-th-mr-on-l0",
  1: "bg-th-mr-l1 text-th-mr-on-l1",
  2: "bg-th-mr-l2 text-th-mr-on-l2",
  3: "bg-th-mr-l3 text-th-mr-on-l3",
  4: "bg-th-bar-now text-th-mr-on-l4",
};

function Calendar({ data, today }: { data: ReviewMonth; today: string }) {
  const weeks = reviewWeeks(data.month, data.days, today);
  return (
    <>
      <div aria-hidden="true" className={MONTH_CLASSES.cal}>
        {MONTH_REVIEW_COPY.weekdays.map((d) => (
          <span key={d} className={MONTH_CLASSES.weekday}>{d}</span>
        ))}
        {weeks.flat().map((cell, i) =>
          cell ? (
            <span key={cell.date} className={cn(MONTH_CLASSES.day, LEVEL_CLASS[cell.level])}>{cell.day}</span>
          ) : (
            <span key={`blank-${i}`} className={MONTH_CLASSES.day} />
          )
        )}
      </div>
      {/* The accessible form: each day says "13 Nov: 9 done". */}
      <table className="sr-only">
        <caption>{MONTH_REVIEW_COPY.calendar}</caption>
        <thead>
          <tr>
            {MONTH_REVIEW_COPY.weekdayNames.map((d) => (
              <th key={d} scope="col">{d}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {weeks.map((week, w) => (
            <tr key={w}>
              {week.map((cell, i) => (
                <td key={i}>{cell ? reviewDayLabel(cell.date, cell.count) : ""}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
      <div aria-hidden="true" className={MONTH_CLASSES.legend}>
        <span>{MONTH_REVIEW_COPY.less}</span>
        {([0, 1, 2, 3, 4] as const).map((l) => (
          <span key={l} className={cn(MONTH_CLASSES.legendSwatch, LEVEL_CLASS[l])} />
        ))}
        <span>{MONTH_REVIEW_COPY.more}</span>
      </div>
    </>
  );
}

function Effort({ data }: { data: ReviewMonth }) {
  const rows = effortRows(data.projects);
  return (
    <section aria-labelledby="mr-effort" className={MONTH_CLASSES.panel}>
      <h2 id="mr-effort" className={MONTH_CLASSES.panelHeading}>{MONTH_REVIEW_COPY.effort}</h2>
      {rows.length === 0 ? (
        <p className="text-th-ink2">{MONTH_REVIEW_COPY.effortEmpty}</p>
      ) : (
        <ul>
          {rows.map((r) => (
            <li key={r.key} className={MONTH_CLASSES.effortRow}>
              <span className="min-w-0 font-bold">{r.name}</span>
              <span className="text-right text-th-ink2">{r.count}</span>
              <span aria-hidden="true" className={MONTH_CLASSES.effortBar}>
                <span className="block h-full rounded-full bg-th-bar-now" style={{ width: `${r.pct}%` }} />
              </span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function Earned({ data }: { data: ReviewMonth }) {
  if (data.awards.length === 0) return null;
  return (
    <section aria-labelledby="mr-earned" className={MONTH_CLASSES.panel}>
      <h2 id="mr-earned" className={MONTH_CLASSES.panelHeading}>{earnedHeading(data.month)}</h2>
      <ul className="flex flex-wrap gap-2.5">
        {data.awards.map((a) => (
          <li key={a.key} className={MONTH_CLASSES.badge}>
            <span aria-hidden="true" className={MONTH_CLASSES.badgeIcon}>
              <Award className="size-4" strokeWidth={2} />
            </span>
            {a.label}
          </li>
        ))}
      </ul>
    </section>
  );
}

function Body({ data, today }: { data: ReviewMonth; today: string }) {
  const best = bestDayBox(data.bestDay);
  return (
    <>
      <div className={MONTH_CLASSES.big4}>
        <div className={MONTH_CLASSES.box}>
          <b className={MONTH_CLASSES.boxValue}>{data.total}</b>
          <span className={MONTH_CLASSES.boxLabel}>{MONTH_REVIEW_COPY.tasksDone}</span>
        </div>
        <div className={MONTH_CLASSES.box}>
          <b className={MONTH_CLASSES.boxValue}>{data.activeDays}</b>
          <span className={MONTH_CLASSES.boxLabel}>{activeDaysLabel(data.daysInMonth)}</span>
        </div>
        <div className={MONTH_CLASSES.hot}>
          <b className={MONTH_CLASSES.boxValue}>{runValue(data.longestRun)}</b>
          <span className={MONTH_CLASSES.hotLabel}>{MONTH_REVIEW_COPY.longestStreak}</span>
        </div>
        <div className={MONTH_CLASSES.box}>
          <b className={MONTH_CLASSES.boxValue}>{best.value}</b>
          <span className={MONTH_CLASSES.boxLabel}>{best.label}</span>
        </div>
      </div>
      <div className={MONTH_CLASSES.two}>
        <section aria-labelledby="mr-cal" className={MONTH_CLASSES.panel}>
          <h2 id="mr-cal" className={MONTH_CLASSES.panelHeading}>{MONTH_REVIEW_COPY.calendar}</h2>
          <Calendar data={data} today={today} />
        </section>
        <div className="flex flex-col gap-3.5">
          <Effort data={data} />
          <Earned data={data} />
        </div>
      </div>
    </>
  );
}

export default function MonthReviewView() {
  const router = useRouter();
  const params = useSearchParams();
  const tz = browserTimeZone();
  const today = useLocalDate(tz);
  const currentMonth = today.slice(0, 7);
  const previousMonth = shiftMonth(currentMonth, -1);
  const { month, replace } = resolveReviewMonth(params?.get("month"), currentMonth);
  const startNext = showStartNext(params?.get("from"), month, previousMonth);

  useEffect(() => {
    if (replace) router.replace(MONTH_ROUTE);
  }, [replace, router]);

  const query = useReviewMonth(month);
  const state = loadStateOf(query, never);
  const firstLoad = useFirstLoad(state.status === "loading");
  const loader = usePresence(firstLoad);
  const pageIn = usePageIn(loader.leaving);
  const data = state.status === "ready" && state.data.month === month ? state.data : undefined;
  const title = reviewTitle(month, currentMonth);
  const go = (to: string) => router.push(monthReviewHref(to), { scroll: false });

  return (
    <>
      <div className={cn(MONTH_CLASSES.root, pageIn.active ? PAGE_IN_CLASS : "")} onAnimationEnd={pageIn.onAnimationEnd}>
        {!firstLoad && (
          <>
            <div className={MONTH_CLASSES.top}>
              <div className="flex flex-col gap-2">
                <p className={MONTH_CLASSES.date}>{longDateLabel(today)}</p>
                <h1 className={MONTH_CLASSES.title} aria-live="polite">
                  {title.lead}
                  <em className={MONTH_CLASSES.em}>{title.em}</em>
                  {title.tail}
                </h1>
                {data ? <p className="text-th-ink2">{reviewSubtitle(data.total, data.previous)}</p> : null}
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {startNext ? (
                  <Link href="/dashboard" className={MONTH_CLASSES.primary}>
                    {startNextLabel(currentMonth)}
                  </Link>
                ) : null}
                <button type="button" aria-label={MONTH_REVIEW_COPY.previous} className={MONTH_CLASSES.nav} onClick={() => go(shiftMonth(month, -1))}>
                  <ChevronLeft aria-hidden="true" strokeWidth={2} />
                </button>
                <button
                  type="button"
                  aria-label={MONTH_REVIEW_COPY.next}
                  className={MONTH_CLASSES.nav}
                  disabled={month >= currentMonth}
                  onClick={() => go(shiftMonth(month, 1))}
                >
                  <ChevronRight aria-hidden="true" strokeWidth={2} />
                </button>
              </div>
            </div>

            {state.status === "error" && (
              <LoadError widget="this month" failure={state.failure} onRetry={() => void query.refetch()} retrying={query.isFetching} />
            )}
            {state.status === "ready" && state.refreshFailure && (
              <LoadError
                widget="this month"
                failure={state.refreshFailure}
                onRetry={() => void query.refetch()}
                retrying={query.isFetching}
                variant="compact"
              />
            )}
            {data ? (
              <Body data={data} today={today} />
            ) : state.status !== "error" ? (
              // Another month loading (the one before stays as placeholder data): a quiet skeleton, not that month.
              <div aria-busy="true" className="min-h-[420px] rounded-[var(--r-card)] border border-solid border-th-line bg-th-card" />
            ) : null}
          </>
        )}
      </div>
      {loader.mounted && <LoadingPage leaving={loader.leaving} />}
    </>
  );
}
