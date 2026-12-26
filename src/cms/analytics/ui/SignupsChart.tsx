"use client";

import { useState } from "react";
import { byWeek } from "../format";
import Chart from "./Chart";
import { DayWeek } from "./Controls";

/** ANL-01: signups per day (or per week on Growth), this period against the previous one. */
export default function SignupsChart({
  dates,
  values,
  prevDates,
  prevValues,
  toggle = false,
  partialLast,
}: {
  dates: string[];
  values: number[];
  prevDates: string[] | null;
  prevValues: number[] | null;
  toggle?: boolean;
  partialLast: boolean;
}) {
  const [by, setBy] = useState<"day" | "week">("day");
  const rows = dates.map((date, i) => ({ date, v: values[i], p: prevValues?.[i] ?? null }));
  const weeks = byWeek(rows, (r) => r.v);
  const prevWeeks = prevValues ? byWeek(rows, (r) => r.p) : null;
  const week = by === "week";
  return (
    <>
      {toggle && (
        <div style={{ alignSelf: "flex-start" }}>
          <DayWeek value={by} onChange={setBy} />
        </div>
      )}
      <Chart
        label={week ? "Signups per week" : "Signups per day"}
        kind={week ? "bar" : "line"}
        dates={week ? weeks.map((w) => w.date) : dates}
        prevDates={week ? null : prevDates}
        partialLast={partialLast}
        series={[
          { name: "This period", values: week ? weeks.map((w) => w.value) : values, tone: "acc" },
          ...(prevValues ? [{ name: "Previous", values: week ? (prevWeeks ?? []).map((w) => w.value) : prevValues, tone: "prev" as const }] : []),
        ]}
      />
    </>
  );
}
