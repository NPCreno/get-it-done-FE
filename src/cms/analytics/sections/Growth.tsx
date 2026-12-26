import { Suspense } from "react";
import type { Growth as GrowthData } from "@/app/contracts/analytics";
import { avg, changePct, METHOD_LABELS, num, pct, SMALL } from "../format";
import { loadGrowth } from "../data";
import { rangeLabel, type View } from "../view";
import CsvMenu from "../ui/CsvMenu";
import { Card, CardError, CardSkeleton, Kpi, KpiError, KpiSkeleton, Legend } from "../ui/parts";
import SourcesTable from "../ui/SourcesTable";
import { SignupsCard } from "./cards";

type R = Awaited<ReturnType<typeof loadGrowth>>;
const METHOD_TONE = { email: "txt", google: "chart", discord: "txt2", facebook: "faint" } as const;

async function GrowthKpis({ load, view }: { load: Promise<R>; view: View }) {
  const r = await load;
  const labels = ["Total signups", "New signups", "Per day, average", "Verified email"];
  if (!r.ok) return <>{labels.map((l) => <KpiError key={l} label={l} refCode={r.ref} />)}</>;
  const { totals: t, previousTotals: p, series, previousSeries } = r.data;
  const perDay = avg(series.map((d) => d.signups));
  return (
    <>
      <Kpi label="Total signups" value={num(t.users)} delta={changePct(t.users, view.compare && view.range.kind === "preset" ? t.usersAtStart : null)} />
      <Kpi label={`New signups · ${rangeLabel(view)}`} value={num(t.signupsInRange)} delta={changePct(t.signupsInRange, p?.signupsInRange)} />
      <Kpi label="Per day, average" value={num(perDay)} delta={changePct(perDay, previousSeries ? avg(previousSeries.map((d) => d.signups)) : null)} />
      <Kpi label="Verified email" value={pct(t.verifiedRate)} sub={`${num(t.verified)} of ${num(t.users)} accounts`} />
    </>
  );
}

function MethodCard({ g }: { g: GrowthData }) {
  const shown = g.methods.filter((m) => m.count !== null && m.count > 0 && m.rate !== null);
  return (
    <Card
      title="Sign-up method"
      tools={
        <CsvMenu
          filename={`signup_method_${g.range.from}_${g.range.to}.csv`}
          columns={["method", "signups", "share", "verified"]}
          rows={g.methods.map((m) => [m.method, m.small ? SMALL : m.count, m.small ? SMALL : pct(m.rate), m.small ? SMALL : pct(m.verifiedRate)])}
        />
      }
    >
      <div className="gaa-stack" role="img" aria-label={shown.map((m) => `${METHOD_LABELS[m.method]} ${pct(m.rate)}`).join(", ") || "No signups in this range"}>
        {shown.map((m) => (
          <div key={m.method} style={{ width: `${(m.rate ?? 0) * 100}%`, background: `var(--${METHOD_TONE[m.method]})` }} />
        ))}
      </div>
      <Legend items={g.methods.map((m) => ({ label: `${METHOD_LABELS[m.method]} ${pct(m.rate, m.small)}`, tone: METHOD_TONE[m.method], box: true }))} />
      <div className="gaa-scroll">
        <table className="t">
          <thead>
            <tr>
              <th scope="col" style={{ width: "40%" }}>Method</th>
              <th scope="col" className="r">Signups</th>
              <th scope="col" className="r">Share</th>
              <th scope="col" className="r">Verified</th>
            </tr>
          </thead>
          <tbody>
            {g.methods.map((m) => (
              <tr key={m.method}>
                <th scope="row">{METHOD_LABELS[m.method]}</th>
                <td className="r">{m.small ? SMALL : num(m.count)}</td>
                <td className="r muted">{pct(m.rate, m.small)}</td>
                <td className="r">{pct(m.verifiedRate, m.small)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="note">Verified: share of the accounts made in this range that have confirmed their email.</p>
    </Card>
  );
}

async function MethodAndSources({ load }: { load: Promise<R> }) {
  const r = await load;
  if (!r.ok)
    return (
      <>
        <CardError title="Sign-up method" refCode={r.ref} />
        <CardError title="Signup source" refCode={r.ref} />
      </>
    );
  return (
    <>
      <MethodCard g={r.data} />
      <SourcesTable sources={r.data.sources} campaigns={r.data.campaigns} range={r.data.range} />
    </>
  );
}

export default function Growth({ user, view }: { user: unknown; view: View }) {
  const load = loadGrowth(user, view);
  return (
    <>
      <div className="gaa-kpis">
        <Suspense fallback={["Total signups", "New signups", "Per day, average", "Verified email"].map((l) => <KpiSkeleton key={l} label={l} />)}>
          <GrowthKpis load={load} view={view} />
        </Suspense>
      </div>
      <Suspense fallback={<CardSkeleton title="Signups" />}>
        <SignupsCard load={load} view={view} onGrowth />
      </Suspense>
      <div className="gaa-two">
        <Suspense fallback={<><CardSkeleton title="Sign-up method" /><CardSkeleton title="Signup source" /></>}>
          <MethodAndSources load={load} />
        </Suspense>
      </div>
    </>
  );
}
