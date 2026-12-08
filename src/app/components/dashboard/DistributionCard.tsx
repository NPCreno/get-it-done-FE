"use client";
import { Database } from "lucide-react";
import ChartDataTable from "@/app/components/ChartDataTable";
import { DISTRIBUTION_COLUMNS, distributionRows } from "@/app/components/chartRows";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/app/components/shadcn/select";
import { useFormState } from "@/app/context/FormProvider";
import type { ITaskDistribution } from "@/app/interface/ITaskDistribution";
import { CardRefreshFailure, CardStatus, type CardLoad } from "./CardStatus";
import { DASH_COPY, distributionCaption, monthLabel } from "./dashboardCopy";
import { DASH_CARD, DASH_CH, DASH_CS, DASH_SM, DASH_SUB } from "./dashClasses";
import { donutSegments } from "./donut";

/** This year's months up to the current one, as the select's options ("1".."12"). */
function monthsSoFar(now = new Date()): { value: string; label: string }[] {
  return Array.from({ length: now.getMonth() + 1 }, (_, i) => ({
    value: String(i + 1),
    label: monthLabel(`${now.getFullYear()}-${String(i + 1).padStart(2, "0")}`),
  }));
}

/**
 * Board 18 "Task Distribution": the month select (`.sel`), a 150 px donut with the month's total in the centre
 * and "Completed tasks" under it, or "No data yet". Segments take the chart tokens in order (board: --d1, --d2).
 */
export default function DistributionCard({ data, load }: { data: ITaskDistribution[]; load: CardLoad }) {
  const { selectedMonth, setSelectedMonth } = useFormState();
  const settled = load.state.status === "ready" || load.state.status === "empty";
  const total = data.reduce((n, d) => n + d.value, 0);
  const segments = donutSegments(data.map((d) => d.value), 60);
  return (
    <section aria-labelledby="dash-dist" className={`${DASH_CARD} ${DASH_SM}`}>
      <div className="flex items-start justify-between gap-2">
        <div>
          <h2 id="dash-dist" className={DASH_CH}>{DASH_COPY.distribution.heading}</h2>
          <p className={DASH_CS}>{DASH_COPY.distribution.sub}</p>
        </div>
        <Select value={selectedMonth} onValueChange={(m) => /^(?:[1-9]|1[0-2])$/.test(m) && setSelectedMonth(m)}>
          <SelectTrigger
            aria-label="Select month"
            className="h-8 min-h-8 w-auto shrink-0 gap-1.5 rounded-lg border-th-edge bg-transparent px-2.5 text-xs font-semibold text-th-ink-hd"
          >
            <SelectValue />
          </SelectTrigger>
          <SelectContent align="end">
            {monthsSoFar().map((m) => (
              <SelectItem key={m.value} value={m.value} className="text-xs">
                {m.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
      {!settled ? (
        <CardStatus load={load} widget="task distribution" />
      ) : total === 0 ? (
        <div className="flex flex-1 flex-col items-center justify-center gap-2.5 py-6 text-center">
          <Database aria-hidden="true" strokeWidth={2} className="size-11 text-th-ink-sub" />
          <p className={DASH_SUB}>{DASH_COPY.distribution.empty}</p>
        </div>
      ) : (
        <div className="grid place-items-center py-2">
          <svg viewBox="0 0 150 150" aria-hidden="true" className="size-[150px]">
            {segments.map((s, i) => (
              <circle
                key={i}
                cx="75"
                cy="75"
                r="60"
                fill="none"
                stroke={`var(--chart-${(i % 4) + 2})`}
                strokeWidth="10"
                strokeDasharray={s.dasharray}
                strokeDashoffset={s.dashoffset}
                transform="rotate(-90 75 75)"
              />
            ))}
            <text x="75" y="80" textAnchor="middle" className="fill-th-ink-hd [font-family:var(--dash-dn-f)] [font-weight:var(--dash-dn-w)] [font-size:var(--dash-dn-s)]">
              {total}
            </text>
            <text x="75" y="98" textAnchor="middle" className="fill-th-ink-sub text-[10px] font-semibold [font-family:var(--dash-f-body)]">
              {DASH_COPY.distribution.centre}
            </text>
          </svg>
        </div>
      )}
      {settled && <ChartDataTable caption={distributionCaption(selectedMonth)} columns={DISTRIBUTION_COLUMNS} rows={distributionRows(data)} />}
      <CardRefreshFailure load={load} widget="task distribution" />
    </section>
  );
}
