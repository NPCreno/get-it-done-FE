"use client";
import ChartDataTable from "@/app/components/ChartDataTable";
import { TREND_COLUMNS, trendRows } from "@/app/components/chartRows";
import type { ITaskCompletionTrendData } from "@/app/interface/ITaskCompletionTrendData";
import { CardRefreshFailure, CardStatus, type CardLoad } from "./CardStatus";
import { DASH_COPY } from "./dashboardCopy";
import { DASH_CARD, DASH_CH, DASH_CS, DASH_SM } from "./dashClasses";
import { trendPaths } from "./trendPath";

/**
 * Board 18 "Task Completion Trend": the week as an area line (130 px), the weekday row, and the footer
 * "Completed: N" · "Last 7 days". The SVG is decorative; `ChartDataTable` carries the numbers.
 */
export default function TrendCard({ data, load }: { data: ITaskCompletionTrendData[]; load: CardLoad }) {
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
