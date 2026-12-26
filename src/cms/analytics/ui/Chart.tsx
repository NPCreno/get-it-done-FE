"use client";

import { useId, useRef, useState, type KeyboardEvent, type MouseEvent } from "react";
import { shortDay } from "../view";

/**
 * ANL-01: one line or bar chart (design A). Current series 2 px amber, others 1.5 px in txt2 / chart grey, the
 * previous period dashed 4/4. Today's point is partial: hollow marker. Tooltip on hover and on keyboard focus
 * (arrow keys, Home, End); an sr-only table carries every value. No draw-in animation.
 */
export type Tone = "acc" | "txt2" | "chart" | "prev";
export interface Series {
  name: string;
  values: (number | null)[];
  tone: Tone;
}

const W = 800;
const H = 180;
const PAD = 10;
const STROKE: Record<Tone, string> = { acc: "var(--acc)", txt2: "var(--txt2)", chart: "var(--chart)", prev: "var(--chart)" };
const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

function longDay(day: string) {
  return `${WEEKDAYS[new Date(`${day}T00:00:00Z`).getUTCDay()]} ${shortDay(day)}`;
}

export function axisLabels(dates: string[]): string[] {
  const n = dates.length;
  if (n === 0) return [];
  if (n <= 5) return dates.map(shortDay);
  return [0, 0.25, 0.5, 0.75, 1].map((f) => shortDay(dates[Math.round(f * (n - 1))]));
}

export default function Chart({
  label,
  dates,
  series,
  kind = "line",
  partialLast = false,
  percent = false,
  prevDates,
}: {
  label: string;
  dates: string[];
  series: Series[];
  kind?: "line" | "bar";
  partialLast?: boolean;
  /** Values are shares (0–1), shown as percents. */
  percent?: boolean;
  prevDates?: string[] | null;
}) {
  const format = (v: number) => (percent ? `${Math.round(v * 100)}%` : v.toLocaleString("en-US"));
  const [active, setActive] = useState<number | null>(null);
  const box = useRef<HTMLDivElement>(null);
  const tableId = useId();
  const n = dates.length;
  const all = series.flatMap((s) => s.values.filter((v): v is number => typeof v === "number"));
  const max = Math.max(1, ...all);
  const x = (i: number) => (n <= 1 ? W / 2 : PAD + (i * (W - 2 * PAD)) / (n - 1));
  const y = (v: number) => H - PAD - (v / max) * (H - 2 * PAD);

  const path = (values: (number | null)[]) => {
    let d = "";
    let pen = false;
    values.forEach((v, i) => {
      if (v === null) {
        pen = false;
        return;
      }
      d += `${pen ? "L" : "M"}${x(i).toFixed(1)} ${y(v).toFixed(1)} `;
      pen = true;
    });
    return d.trim();
  };

  const pick = (e: MouseEvent<HTMLDivElement>) => {
    const r = box.current?.getBoundingClientRect();
    if (!r || n === 0) return;
    const f = (e.clientX - r.left) / r.width;
    setActive(Math.max(0, Math.min(n - 1, Math.round(f * (n - 1)))));
  };
  const key = (e: KeyboardEvent<HTMLDivElement>) => {
    if (n === 0) return;
    const cur = active ?? n - 1;
    const next =
      e.key === "ArrowLeft" ? Math.max(0, cur - 1)
      : e.key === "ArrowRight" ? Math.min(n - 1, cur + 1)
      : e.key === "Home" ? 0
      : e.key === "End" ? n - 1
      : e.key === "Escape" ? null
      : undefined;
    if (next === undefined) return;
    e.preventDefault();
    setActive(next);
  };

  const slot = (W - 2 * PAD) / Math.max(1, n);
  const barW = (slot * 0.7) / Math.max(1, series.length);
  const cur = series[0];
  const prev = series.find((s) => s.tone === "prev");
  const change =
    active !== null && cur && prev && typeof cur.values[active] === "number" && typeof prev.values[active] === "number"
      ? (prev.values[active] as number) === 0
        ? null
        : Math.round((((cur.values[active] as number) - (prev.values[active] as number)) / (prev.values[active] as number)) * 100)
      : null;

  const valueText = (i: number) =>
    n === 0
      ? "No data"
      : `${longDay(dates[i])}: ${series.map((s) => `${s.name} ${typeof s.values[i] === "number" ? format(s.values[i] as number) : "no data"}`).join(", ")}`;

  return (
    <div>
      <div
        ref={box}
        className="gaa-chart"
        tabIndex={0}
        role="slider"
        aria-label={`${label}. Use the left and right arrow keys to read each day.`}
        aria-describedby={tableId}
        aria-valuemin={0}
        aria-valuemax={Math.max(0, n - 1)}
        aria-valuenow={active ?? Math.max(0, n - 1)}
        aria-valuetext={valueText(active ?? n - 1)}
        onMouseMove={pick}
        onMouseLeave={() => setActive(null)}
        onFocus={() => setActive((a) => a ?? n - 1)}
        onBlur={() => setActive(null)}
        onKeyDown={key}
      >
        <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" aria-hidden="true">
          {[0, 1, 2, 3, 4].map((g) => (
            <line key={g} x1={0} x2={W} y1={PAD + (g * (H - 2 * PAD)) / 4} y2={PAD + (g * (H - 2 * PAD)) / 4} stroke="var(--line)" vectorEffect="non-scaling-stroke" />
          ))}
          {kind === "bar"
            ? series.map((s, si) =>
                s.values.map((v, i) =>
                  v === null ? null : (
                    <rect
                      key={`${si}-${i}`}
                      x={PAD + i * slot + slot * 0.15 + si * barW}
                      y={y(v)}
                      width={Math.max(1, barW - 1)}
                      height={Math.max(0, H - PAD - y(v))}
                      rx={1.5}
                      fill={STROKE[s.tone]}
                      opacity={partialLast && i === n - 1 ? 0.5 : 1}
                    />
                  )
                )
              )
            : [...series].reverse().map((s) => (
                <path
                  key={s.name}
                  d={path(s.values)}
                  fill="none"
                  stroke={STROKE[s.tone]}
                  strokeWidth={s === cur ? 2 : 1.5}
                  strokeDasharray={s.tone === "prev" ? "4 4" : undefined}
                  vectorEffect="non-scaling-stroke"
                />
              ))}
          {active !== null && <line x1={x(active)} x2={x(active)} y1={PAD} y2={H - PAD} stroke="var(--txt2)" strokeDasharray="2 3" vectorEffect="non-scaling-stroke" />}
        </svg>
        {/* Markers in HTML so they stay round on a stretched SVG. */}
        {kind === "line" && partialLast && cur && typeof cur.values[n - 1] === "number" && (
          <span
            aria-hidden="true"
            style={{
              position: "absolute",
              left: `${(x(n - 1) / W) * 100}%`,
              top: `${(y(cur.values[n - 1] as number) / H) * 180}px`,
              width: 9,
              height: 9,
              marginLeft: -4.5,
              marginTop: -4.5,
              borderRadius: "50%",
              border: "2px solid var(--acc)",
              background: "var(--card)",
            }}
          />
        )}
        {active !== null && (
          <div className="gaa-tip" style={{ left: `${Math.min(85, Math.max(15, (x(active) / W) * 100))}%` }} aria-hidden="true">
            <b>
              {longDay(dates[active])}
              {partialLast && active === n - 1 ? " · so far" : ""}
            </b>
            {series.map((s) => (
              <div key={s.name}>
                <span className="muted">{s.tone === "prev" && prevDates?.[active] ? `${s.name} (${shortDay(prevDates[active])})` : s.name}</span>
                <span className="num">{typeof s.values[active] === "number" ? format(s.values[active] as number) : "–"}</span>
              </div>
            ))}
            {change !== null && (
              <div>
                <span className="muted">Change</span>
                <span className="num">{`${change > 0 ? "+" : ""}${change}%`}</span>
              </div>
            )}
          </div>
        )}
      </div>
      <div className="gaa-axis" aria-hidden="true">
        {axisLabels(dates).map((l, i) => (
          <span key={i}>{l}</span>
        ))}
      </div>
      {partialLast && <p className="note" style={{ marginTop: 6 }}>Today so far: the last point is partial{kind === "line" ? " and shown hollow" : " and shown lighter"}.</p>}
      <table className="sr" id={tableId}>
        <caption>{label}</caption>
        <thead>
          <tr>
            <th scope="col">Day</th>
            {series.map((s) => (
              <th key={s.name} scope="col">
                {s.name}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {dates.map((d, i) => (
            <tr key={d}>
              <th scope="row">{d}</th>
              {series.map((s) => (
                <td key={s.name}>{typeof s.values[i] === "number" ? format(s.values[i] as number) : "no data"}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/** A tiny trend line for a KPI tile (decorative). */
export function Spark({ values }: { values: (number | null)[] }) {
  const v = values.filter((x): x is number => typeof x === "number");
  if (v.length < 2) return null;
  const max = Math.max(1, ...v);
  const min = Math.min(...v);
  const n = values.length;
  let d = "";
  let pen = false;
  values.forEach((val, i) => {
    if (val === null) {
      pen = false;
      return;
    }
    const px = 2 + (i * 116) / Math.max(1, n - 1);
    const py = 30 - ((val - min) / Math.max(1, max - min)) * 28;
    d += `${pen ? "L" : "M"}${px.toFixed(1)} ${py.toFixed(1)} `;
    pen = true;
  });
  return (
    <svg viewBox="0 0 120 32" style={{ width: "100%", height: 32, display: "block" }} aria-hidden="true" preserveAspectRatio="none">
      <path d={d.trim()} fill="none" stroke="var(--acc)" strokeWidth={1.6} vectorEffect="non-scaling-stroke" />
    </svg>
  );
}
