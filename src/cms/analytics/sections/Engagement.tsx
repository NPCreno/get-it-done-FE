import { Suspense } from "react";
import { changePct, changePts, FEATURE_LABELS, num, pct, shortDay, SMALL } from "../format";
import { loadEngagement } from "../data";
import { utcToday, viewDays, viewHref, type View } from "../view";
import Chart from "../ui/Chart";
import CsvMenu from "../ui/CsvMenu";
import { Card, CardError, CardSkeleton, EmptyState, Kpi, KpiError, KpiSkeleton, Legend, ShareBar } from "../ui/parts";
import { ActiveUsersCard } from "./cards";

type R = Awaited<ReturnType<typeof loadEngagement>>;
const KPIS = ["DAU", "WAU", "MAU", "DAU / MAU", "Activation · first task in 24 h"];

async function EngagementKpis({ load }: { load: Promise<R> }) {
  const r = await load;
  if (!r.ok) return <>{KPIS.map((l) => <KpiError key={l} label={l} refCode={r.ref} />)}</>;
  const { active: a, previousActive: p, activation, previousActivation } = r.data;
  return (
    <>
      <Kpi label="DAU" value={num(a.dau)} delta={changePct(a.dau, p?.dau)} />
      <Kpi label="WAU" value={num(a.wau)} delta={changePct(a.wau, p?.wau)} />
      <Kpi label="MAU" value={num(a.mau)} delta={changePct(a.mau, p?.mau)} />
      <Kpi label="DAU / MAU" value={pct(a.stickiness)} delta={changePts(a.stickiness, p?.stickiness)} />
      <Kpi
        label="Activation · first task in 24 h"
        value={pct(activation.rate)}
        delta={changePts(activation.rate, previousActivation?.rate)}
        sub={`${num(activation.activated)} of ${num(activation.cohort)} new accounts`}
      />
    </>
  );
}

async function RetentionCard({ load }: { load: Promise<R> }) {
  const r = await load;
  if (!r.ok) return <CardError title="Retention by signup week" refCode={r.ref} />;
  const rows = [...r.data.retention];
  const cell = (v: number | null, small: boolean) => (small ? SMALL : v === null ? "—" : pct(v));
  return (
    <Card
      title="Retention by signup week"
      tools={
        <CsvMenu
          filename={`retention_${r.data.range.from}_${r.data.range.to}.csv`}
          columns={["signup_week", "users", "day1", "day7", "day30"]}
          rows={rows.map((c) => [c.week, c.size, cell(c.day1, c.small), cell(c.day7, c.small), cell(c.day30, c.small)])}
        />
      }
    >
      <div className="gaa-scroll">
        <table className="t">
          <thead>
            <tr>
              <th scope="col">Signup week</th>
              <th scope="col" className="r">Users</th>
              <th scope="col" className="r">Day 1</th>
              <th scope="col" className="r">Day 7</th>
              <th scope="col" className="r">Day 30</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((c) => (
              <tr key={c.week}>
                <th scope="row">Week of {shortDay(c.week)}</th>
                <td className="r">{num(c.size)}</td>
                <td className="r">{cell(c.day1, c.small)}</td>
                <td className="r">{cell(c.day7, c.small)}</td>
                <td className="r">{cell(c.day30, c.small)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="note">— = not reached yet. Day N is the share who used the app again N or more days after signing up (UTC weeks from Monday).</p>
    </Card>
  );
}

async function FeatureCard({ load, view }: { load: Promise<R>; view: View }) {
  const r = await load;
  if (!r.ok) return <CardError title="Feature use · % of active users" refCode={r.ref} />;
  const f = r.data.features;
  const bars = f.filter((x) => x.key !== "search");
  const search = f.find((x) => x.key === "search");
  const nobody = bars.every((x) => (x.users ?? 0) === 0 && !x.small);
  const days = viewDays(view);
  return (
    <Card
      title="Feature use · % of active users"
      tools={
        <CsvMenu
          filename={`feature_use_${r.data.range.from}_${r.data.range.to}.csv`}
          columns={["feature", "active_users", "share", "count"]}
          rows={f.map((x) => [x.key, x.small ? SMALL : x.users, x.small ? SMALL : pct(x.rate), x.count])}
        />
      }
    >
      {nobody ? (
        <EmptyState
          title="No activity in this range"
          text={`Nobody used the app between ${shortDay(r.data.range.from)} and ${shortDay(r.data.range.to)}.${days < 90 ? " Try a longer range." : ""}`}
          action={days < 90 ? { href: viewHref("engagement", { range: { kind: "preset", days: 90 }, compare: view.compare }), label: "Show 90 days" } : undefined}
        />
      ) : (
        <>
          {bars.map((x) => (
            <ShareBar key={x.key} label={FEATURE_LABELS[x.key]} share={x.small ? null : x.rate} text={pct(x.rate, x.small)} accent={x.key === "bulletin"} />
          ))}
          <div className="gaa-feat">
            <span>{FEATURE_LABELS.search}</span>
            <span className="muted">{num(search?.count ?? 0)} search requests in this range</span>
            <span />
          </div>
        </>
      )}
      <p className="note">Bulletin and Legacy add to 100%: each person has one dashboard. Search is a count of requests, not people.</p>
    </Card>
  );
}

async function TasksCard({ load }: { load: Promise<R> }) {
  const r = await load;
  const title = "Tasks made and done per day, all users";
  if (!r.ok) return <CardError title={title} refCode={r.ref} />;
  const s = r.data.series;
  return (
    <Card
      title={title}
      tools={
        <CsvMenu
          filename={`tasks_per_day_${r.data.range.from}_${r.data.range.to}.csv`}
          columns={["date", "done", "made"]}
          rows={s.map((d) => [d.date, d.tasksCompleted, d.tasksCreated])}
          prev={r.data.previousSeries ? r.data.previousSeries.map((d) => [d.date, d.tasksCompleted, d.tasksCreated]) : null}
        />
      }
    >
      <Legend items={[{ label: "Done", tone: "acc", box: true }, { label: "Made", tone: "chart", box: true }]} />
      <Chart
        label="Tasks done and made per day"
        kind="bar"
        dates={s.map((d) => d.date)}
        partialLast={r.data.range.to === utcToday()}
        series={[
          { name: "Done", values: s.map((d) => d.tasksCompleted), tone: "acc" },
          { name: "Made", values: s.map((d) => d.tasksCreated), tone: "chart" },
        ]}
      />
      <p className="note">Made counts one-off tasks and new repeating tasks, not the days a repeating task adds by itself.</p>
    </Card>
  );
}

export default function Engagement({ user, view }: { user: unknown; view: View }) {
  const load = loadEngagement(user, view);
  return (
    <>
      <div className="gaa-kpis">
        <Suspense fallback={KPIS.map((l) => <KpiSkeleton key={l} label={l} />)}>
          <EngagementKpis load={load} />
        </Suspense>
      </div>
      <Suspense fallback={<CardSkeleton title="DAU · WAU · MAU" />}>
        <ActiveUsersCard load={load} view={view} onEngagement />
      </Suspense>
      <div className="gaa-two">
        <Suspense fallback={<CardSkeleton title="Retention by signup week" />}>
          <RetentionCard load={load} />
        </Suspense>
        <Suspense fallback={<CardSkeleton title="Feature use · % of active users" />}>
          <FeatureCard load={load} view={view} />
        </Suspense>
      </div>
      <Suspense fallback={<CardSkeleton title="Tasks made and done per day, all users" />}>
        <TasksCard load={load} />
      </Suspense>
    </>
  );
}

