import { Suspense } from "react";
import { avg, changeAbs, changePct, changePts, num, pct } from "../format";
import { loadEngagement, loadFeedback, loadGrowth, loadHealth } from "../data";
import { rangeLabel, type View } from "../view";
import { Spark } from "../ui/Chart";
import { CardSkeleton, Kpi, KpiError, KpiSkeleton } from "../ui/parts";
import { ActiveUsersCard, LatestFeedbackCard, SignupsCard } from "./cards";

const LABELS = ["Total signups", "New signups", "DAU / MAU", "Activation · first task in 24 h", "Verified email", "Tasks done / day", "Failed logins / day", "New feedback"];

async function SummaryKpis({ user, view }: { user: unknown; view: View }) {
  const [g, e, h, f] = await Promise.all([loadGrowth(user, view), loadEngagement(user, view), loadHealth(user, view), loadFeedback(user, view, { limit: "3" })]);
  const tiles = [];
  if (g.ok) {
    const t = g.data.totals;
    const p = g.data.previousTotals;
    tiles.push(
      <Kpi key="total" label="Total signups" value={num(t.users)} delta={changePct(t.users, view.compare && view.range.kind === "preset" ? t.usersAtStart : null)} spark={<Spark values={g.data.series.map((d) => d.signups)} />} />,
      <Kpi key="new" label={`New signups · ${rangeLabel(view)}`} value={num(t.signupsInRange)} delta={changePct(t.signupsInRange, p?.signupsInRange)} />
    );
  } else tiles.push(<KpiError key="total" label="Total signups" refCode={g.ref} />, <KpiError key="new" label="New signups" refCode={g.ref} />);
  if (e.ok) {
    const a = e.data;
    tiles.push(
      <Kpi key="stick" label="DAU / MAU" value={pct(a.active.stickiness)} delta={changePts(a.active.stickiness, a.previousActive?.stickiness)} sub={`${num(a.active.dau)} of ${num(a.active.mau)}`} />,
      <Kpi key="act" label="Activation · first task in 24 h" value={pct(a.activation.rate)} delta={changePts(a.activation.rate, a.previousActivation?.rate)} sub={`${num(a.activation.activated)} of ${num(a.activation.cohort)} new accounts`} />
    );
  } else tiles.push(<KpiError key="stick" label="DAU / MAU" refCode={e.ref} />, <KpiError key="act" label="Activation" refCode={e.ref} />);
  if (g.ok) tiles.push(<Kpi key="ver" label="Verified email" value={pct(g.data.totals.verifiedRate)} sub="of all accounts" />);
  else tiles.push(<KpiError key="ver" label="Verified email" refCode={g.ref} />);
  if (e.ok) {
    const cur = avg(e.data.series.map((d) => d.tasksCompleted));
    const prev = e.data.previousSeries ? avg(e.data.previousSeries.map((d) => d.tasksCompleted)) : null;
    tiles.push(<Kpi key="done" label="Tasks done / day" value={num(cur)} delta={changePct(cur, prev)} spark={<Spark values={e.data.series.map((d) => d.tasksCompleted)} />} />);
  } else tiles.push(<KpiError key="done" label="Tasks done / day" refCode={e.ref} />);
  if (h.ok) {
    const cur = avg(h.data.series.map((d) => d.loginFailed));
    const prev = h.data.previousSeries ? avg(h.data.previousSeries.map((d) => d.loginFailed)) : null;
    tiles.push(<Kpi key="fail" label="Failed logins / day" value={num(cur)} delta={changePct(cur, prev, false)} />);
  } else tiles.push(<KpiError key="fail" label="Failed logins / day" refCode={h.ref} />);
  if (f.ok) tiles.push(<Kpi key="fb" label="New feedback" value={num(f.data.newInRange)} delta={changeAbs(f.data.newInRange, f.data.previousNewInRange)} sub={`${num(f.data.unread)} unread`} />);
  else tiles.push(<KpiError key="fb" label="New feedback" refCode={f.ref} />);
  return <>{tiles}</>;
}

export default function Summary({ user, view }: { user: unknown; view: View }) {
  return (
    <>
      <div className="gaa-kpis">
        <Suspense fallback={LABELS.map((l) => <KpiSkeleton key={l} label={l} />)}>
          <SummaryKpis user={user} view={view} />
        </Suspense>
      </div>
      <div className="gaa-two">
        <Suspense fallback={<CardSkeleton title="Signups per day" />}>
          <SignupsCard load={loadGrowth(user, view)} view={view} />
        </Suspense>
        <Suspense fallback={<CardSkeleton title="Active users" />}>
          <ActiveUsersCard load={loadEngagement(user, view)} view={view} />
        </Suspense>
      </div>
      <Suspense fallback={<CardSkeleton title="Latest feedback" height={140} />}>
        <LatestFeedbackCard load={loadFeedback(user, view, { limit: "3" })} view={view} />
      </Suspense>
    </>
  );
}
