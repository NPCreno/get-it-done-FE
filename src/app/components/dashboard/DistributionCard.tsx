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
import { useWidgetSize, type WidgetSize } from "./widgetSize";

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
function MonthSelect() {
  const { selectedMonth, setSelectedMonth } = useFormState();
  return (
    <Select value={selectedMonth} onValueChange={(m) => /^(?:[1-9]|1[0-2])$/.test(m) && setSelectedMonth(m)}>
      <SelectTrigger
        aria-label="Select month"
        className="h-8 min-h-8 w-auto shrink-0 gap-1.5 rounded-[4px] border-th-edge bg-transparent px-2 text-xs font-semibold text-th-ink-hd"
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
  );
}

/** A slice's colour, by its place among the non-zero slices (the donut skips zeros). */
const sliceColour = (i: number) => `var(--chart-${(i % 4) + 2})`;

function Donut({ values, total, className }: { values: number[]; total: number; className?: string }) {
  const segments = donutSegments(values, 60);
  return (
    <svg viewBox="0 0 150 150" aria-hidden="true" className={className}>
      {segments.map((seg, i) => (
        <circle
          key={i}
          cx="75"
          cy="75"
          r="60"
          fill="none"
          stroke={sliceColour(i)}
          strokeWidth="14"
          strokeDasharray={seg.dasharray}
          strokeDashoffset={seg.dashoffset}
          transform="rotate(-90 75 75)"
        />
      ))}
      <text x="75" y="84" textAnchor="middle" className="fill-th-ink-hd text-[28px] font-bold [font-family:var(--dash-f-body)]">
        {total}
      </text>
    </svg>
  );
}

/**
 * FEAT-16g (detailed A): the distribution on the bulletin. 2 rows: a stacked bar with the top 2 (3 columns) or
 * every project inline (4). 3+ rows: the donut over the legend (3 columns) or beside it (4); 4×4 adds the counts
 * and "38 tasks done in December".
 */
function BulletinDistribution({ data, load, size }: { data: ITaskDistribution[]; load: CardLoad; size: WidgetSize }) {
  const { selectedMonth } = useFormState();
  const settled = load.state.status === "ready" || load.state.status === "empty";
  const slices = data.filter((d) => d.value > 0).map((d, i) => ({ ...d, colour: sliceColour(i) }));
  const total = slices.reduce((n, d) => n + d.value, 0);
  const wide = size.w >= 4;
  const bar = size.h <= 2;
  const ranked = [...slices].sort((a, b) => b.value - a.value);
  const legend = bar ? (wide ? slices : ranked.slice(0, 2)) : wide ? slices : ranked.slice(0, size.h >= 4 ? 4 : 2);
  const counts = wide && size.h >= 4;
  const monthName = monthLabel(`2000-${selectedMonth.padStart(2, "0")}`);
  const legendList = (
    <ul className={bar && wide ? "flex flex-wrap gap-x-3 gap-y-1" : "flex min-w-0 flex-col gap-1"}>
      {legend.map((d) => (
        <li key={d.title} className="flex min-w-0 items-center gap-1.5 text-xs text-th-ink-hd">
          <span aria-hidden="true" className="size-2 shrink-0 rounded-[2px]" style={{ background: d.colour }} />
          <span className="truncate">{d.title}</span>
          {(counts || bar) && <span className="ml-auto shrink-0 pl-1 font-semibold text-th-ink-sub">{d.value}</span>}
        </li>
      ))}
    </ul>
  );
  return (
    <section aria-labelledby="dash-dist" className={`${DASH_CARD} ${DASH_SM} min-h-0`}>
      <div className="flex items-center justify-between gap-2">
        <h2 id="dash-dist" className={`${DASH_CH} truncate`}>{DASH_COPY.distribution.heading}</h2>
        <MonthSelect />
      </div>
      {!settled ? (
        <CardStatus load={load} widget="task distribution" />
      ) : total === 0 ? (
        <div className="flex min-h-0 flex-1 flex-col items-center justify-center gap-1.5 text-center">
          <Database aria-hidden="true" strokeWidth={2} className="size-7 text-th-ink-sub" />
          <p className={DASH_CS}>{DASH_COPY.distribution.empty}</p>
        </div>
      ) : bar ? (
        <div className="flex min-h-0 flex-1 flex-col justify-center gap-2">
          <div aria-hidden="true" className="flex h-3 w-full overflow-hidden rounded-[4px]">
            {slices.map((d) => (
              <span key={d.title} style={{ width: `${(d.value / total) * 100}%`, background: d.colour }} />
            ))}
          </div>
          {legendList}
        </div>
      ) : (
        <div className={`flex min-h-0 flex-1 gap-3 ${wide ? "flex-row items-center" : "flex-col items-center"}`}>
          <div className={`grid min-h-0 place-items-center ${wide ? "h-full max-w-[50%] shrink-0" : "w-full flex-1"}`}>
            <Donut values={slices.map((d) => d.value)} total={total} className="aspect-square h-full max-h-full max-w-full" />
          </div>
          <div className={`flex min-w-0 flex-col gap-2 ${wide ? "flex-1" : "w-full"}`}>
            {legendList}
            {counts && <p className={DASH_CS}>{total} tasks done in {monthName}</p>}
          </div>
        </div>
      )}
      {settled && <ChartDataTable caption={distributionCaption(selectedMonth)} columns={DISTRIBUTION_COLUMNS} rows={distributionRows(data)} />}
      <CardRefreshFailure load={load} widget="task distribution" />
    </section>
  );
}

export default function DistributionCard({ data, load }: { data: ITaskDistribution[]; load: CardLoad }) {
  const size = useWidgetSize();
  if (size) return <BulletinDistribution data={data} load={load} size={size} />;
  return <LegacyDistribution data={data} load={load} />;
}

function LegacyDistribution({ data, load }: { data: ITaskDistribution[]; load: CardLoad }) {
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
