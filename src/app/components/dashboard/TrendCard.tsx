"use client";
import ChartDataTable from "@/app/components/ChartDataTable";
import { TREND_COLUMNS, trendRows } from "@/app/components/chartRows";
import type { ITaskCompletionTrendData } from "@/app/interface/ITaskCompletionTrendData";
import { CardRefreshFailure, CardStatus, type CardLoad } from "./CardStatus";
import { DASH_COPY } from "./dashboardCopy";
import { DASH_CARD, DASH_CH, DASH_CS, DASH_SM } from "./dashClasses";
import { trendPaths } from "./trendPath";
import { useWidgetSize, type WidgetSize } from "./widgetSize";

/** The week's best day ("Thu", 5), or null when nothing was done. */
export function bestDay(data: ITaskCompletionTrendData[]): { day: string; count: number } | null {
  let best: ITaskCompletionTrendData | null = null;
  for (const d of data) if (d.completed > 0 && (!best || d.completed > best.completed)) best = d;
  return best ? { day: best.day, count: best.completed } : null;
}

const STAT_B = "block text-[22px] font-bold leading-7 text-th-ink-hd";
const STAT_L = "text-[10px] font-semibold leading-3 text-th-ink-sub";

/**
 * FEAT-16g (detailed A "Reflow"): the trend on the bulletin. The chart takes every pixel the widget has
 * (6×2 → 8×4); 3+ rows add gridlines and the legend; 7 columns with 3+ rows add a compact stats line; 8 columns
 * add the stats panel beside the chart.
 */
function BulletinTrend({ data, load, size }: { data: ITaskCompletionTrendData[]; load: CardLoad; size: WidgetSize }) {
  const settled = load.state.status === "ready" || load.state.status === "empty";
  const { line, area } = trendPaths(data.map((d) => d.completed));
  const total = data.reduce((n, d) => n + d.completed, 0);
  const best = bestDay(data);
  const tall = size.h >= 3;
  const panel = size.w >= 8;
  const compact = !panel && size.w >= 7 && tall;
  return (
    <section aria-labelledby="dash-trend" className={`${DASH_CARD} ${DASH_SM} min-h-0`}>
      <div className="flex items-baseline justify-between gap-2">
        <h2 id="dash-trend" className={DASH_CH}>{DASH_COPY.trend.heading}</h2>
        {settled && <span className="shrink-0 text-xs font-semibold text-th-ink-sub"><b className="text-th-ink-hd">{total}</b> done</span>}
      </div>
      {!settled ? (
        <CardStatus load={load} widget="task completion trend" />
      ) : (
        <div className="flex min-h-0 flex-1 gap-4">
          <div className="flex min-h-0 min-w-0 flex-1 flex-col gap-1.5">
            {tall && (
              <div aria-hidden="true" className="flex items-center gap-1.5 text-[11px] text-th-ink-sub">
                <span className="size-2 rounded-full bg-[color:var(--chart-1)]" />
                Done
              </div>
            )}
            <svg viewBox="0 0 300 130" preserveAspectRatio="none" aria-hidden="true" className="min-h-[40px] w-full flex-1">
              <line x1="0" y1="120" x2="300" y2="120" stroke="var(--edge)" vectorEffect="non-scaling-stroke" />
              {tall && (
                <>
                  <line x1="0" y1="80" x2="300" y2="80" stroke="var(--edge)" strokeDasharray="3 4" vectorEffect="non-scaling-stroke" />
                  <line x1="0" y1="40" x2="300" y2="40" stroke="var(--edge)" strokeDasharray="3 4" vectorEffect="non-scaling-stroke" />
                </>
              )}
              <path d={area} fill="var(--chart-1)" opacity={0.18} />
              <path d={line} fill="none" stroke="var(--chart-1)" strokeWidth={2.5} strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
            </svg>
            <div aria-hidden="true" className="flex justify-between text-[11px] text-th-ink-sub">
              {data.map((d) => (
                <span key={d.date}>{d.day}</span>
              ))}
            </div>
            {compact && (
              <p className="flex gap-4 text-xs text-th-ink-sub">
                <span><b className="text-th-ink-hd">{total}</b> done</span>
                {best && <span><b className="text-th-ink-hd">{best.day}</b> best day</span>}
              </p>
            )}
          </div>
          {panel && (
            <div className="flex w-[120px] shrink-0 flex-col justify-center gap-3 border-l border-solid border-th-edge pl-4">
              <div><b className={STAT_B}>{total}</b><span className={STAT_L}>done this week</span></div>
              <div>
                <b className={STAT_B}>{best ? best.day : "—"}{best && <span className="ml-1 text-sm font-semibold text-th-ink-sub">· {best.count}</span>}</b>
                <span className={STAT_L}>best day</span>
              </div>
            </div>
          )}
          <ChartDataTable caption="Tasks completed per day this week" columns={TREND_COLUMNS} rows={trendRows(data)} />
        </div>
      )}
      {settled && <CardRefreshFailure load={load} widget="task completion trend" />}
    </section>
  );
}

/**
 * Board 18 "Task Completion Trend": the week as an area line (130 px), the weekday row, and the footer
 * "Completed: N" · "Last 7 days". The SVG is decorative; `ChartDataTable` carries the numbers.
 */
export default function TrendCard({ data, load }: { data: ITaskCompletionTrendData[]; load: CardLoad }) {
  const size = useWidgetSize();
  if (size) return <BulletinTrend data={data} load={load} size={size} />;
  const settled = load.state.status === "ready" || load.state.status === "empty";
  const { line, area } = trendPaths(data.map((d) => d.completed));
  const total = data.reduce((n, d) => n + d.completed, 0);
  return (
    <section aria-labelledby="dash-trend" className={`${DASH_CARD} ${DASH_SM}`}>
      <div>
        <h2 id="dash-trend" className={DASH_CH}>{DASH_COPY.trend.heading}</h2>
        <p className={DASH_CS}>{DASH_COPY.trend.sub}</p>
      </div>
      {!settled ? (
        <CardStatus load={load} widget="task completion trend" />
      ) : (
        <>
          <svg viewBox="0 0 300 130" preserveAspectRatio="none" aria-hidden="true" className="h-[130px] w-full">
            <line x1="0" y1="120" x2="300" y2="120" stroke="var(--edge)" />
            <line x1="0" y1="80" x2="300" y2="80" stroke="var(--edge)" strokeDasharray="3 4" />
            <line x1="0" y1="40" x2="300" y2="40" stroke="var(--edge)" strokeDasharray="3 4" />
            <path d={area} fill="var(--chart-1)" opacity={0.18} />
            <path d={line} fill="none" stroke="var(--chart-1)" strokeWidth={2.5} strokeLinejoin="round" />
          </svg>
          <div aria-hidden="true" className="flex justify-between text-[11px] text-th-ink-sub">
            {data.map((d) => (
              <span key={d.date}>{d.day}</span>
            ))}
          </div>
          <div className="flex justify-between pt-1.5 text-xs text-th-ink-sub">
            <span>
              {DASH_COPY.trend.completed} <b className="text-th-ink-hd">{total}</b>
            </span>
            <span>{DASH_COPY.trend.range}</span>
          </div>
          <ChartDataTable caption="Tasks completed per day this week" columns={TREND_COLUMNS} rows={trendRows(data)} />
          <CardRefreshFailure load={load} widget="task completion trend" />
        </>
      )}
    </section>
  );
}
