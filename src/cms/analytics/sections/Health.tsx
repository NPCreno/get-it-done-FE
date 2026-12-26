import { Suspense } from "react";
import { avg, bytes, changeAbs, changePct, duration, EMAIL_LABELS, num, pct, rangeShort, sum, timeUtc } from "../format";
import { loadHealth } from "../data";
import { utcToday, type View } from "../view";
import Chart from "../ui/Chart";
import CsvMenu from "../ui/CsvMenu";
import { Card, CardError, CardSkeleton, Kpi, KpiError, KpiSkeleton, Legend } from "../ui/parts";

type R = Awaited<ReturnType<typeof loadHealth>>;
const KPIS = ["Failed logins / day", "Rate-limit hits / day", "Email send failures", "Trash purge runs"];
/** vercel.json runs the trash purge at 19:30 UTC every day. */
export function nextPurge(now = new Date()): string {
  const at = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate(), 19, 30));
  if (at.getTime() <= now.getTime()) at.setUTCDate(at.getUTCDate() + 1);
  return timeUtc(at.toISOString());
}

async function HealthKpis({ load, view }: { load: Promise<R>; view: View }) {
  const r = await load;
  if (!r.ok) return <>{KPIS.map((l) => <KpiError key={l} label={l} refCode={r.ref} />)}</>;
  const { series: s, previousSeries: p, runs } = r.data;
  const lf = avg(s.map((d) => d.loginFailed));
  const rl = avg(s.map((d) => d.rateLimited));
  const ef = sum(s.map((d) => d.emailFailed));
  return (
    <>
      <Kpi label="Failed logins / day" value={num(lf)} delta={changePct(lf, p ? avg(p.map((d) => d.loginFailed)) : null, false)} />
      <Kpi label="Rate-limit hits / day" value={num(rl)} delta={changePct(rl, p ? avg(p.map((d) => d.rateLimited)) : null, false)} />
      <Kpi label={`Email send failures · ${rangeShort(view)}`} value={num(ef ?? 0)} delta={changeAbs(ef, p ? sum(p.map((d) => d.emailFailed)) : null, false)} />
      <Kpi label="Trash purge runs" value={`${num(runs.ok)} / ${num(runs.inRange)}`} sub={`${runs.failed > 0 ? `${runs.failed} failed · ` : ""}Next run ${nextPurge()}`} />
    </>
  );
}

async function LoginsCard({ load }: { load: Promise<R> }) {
  const title = "Failed logins and rate-limit hits per day";
  const r = await load;
  if (!r.ok) return <CardError title={title} refCode={r.ref} />;
  const s = r.data.series;
  return (
    <Card
      title={title}
      tools={
        <CsvMenu
          filename={`logins_rate_limits_${r.data.range.from}_${r.data.range.to}.csv`}
          columns={["date", "failed_logins", "rate_limit_hits"]}
          rows={s.map((d) => [d.date, d.loginFailed, d.rateLimited])}
          prev={r.data.previousSeries ? r.data.previousSeries.map((d) => [d.date, d.loginFailed, d.rateLimited]) : null}
        />
      }
    >
      <Legend items={[{ label: "Failed logins", tone: "acc" }, { label: "Rate-limit hits", tone: "txt2" }]} />
      <Chart
        label={title}
        dates={s.map((d) => d.date)}
        partialLast={r.data.range.to === utcToday()}
        series={[
          { name: "Failed logins", values: s.map((d) => d.loginFailed), tone: "acc" },
          { name: "Rate-limit hits", values: s.map((d) => d.rateLimited), tone: "txt2" },
        ]}
      />
    </Card>
  );
}

async function EmailCard({ load }: { load: Promise<R> }) {
  const r = await load;
  if (!r.ok) return <CardError title="Email send failures" refCode={r.ref} />;
  const e = r.data.email;
  return (
    <Card
      title="Email send failures"
      tools={<CsvMenu filename={`email_failures_${r.data.range.from}_${r.data.range.to}.csv`} columns={["email_type", "sent", "failed", "fail_rate"]} rows={e.map((x) => [x.kind, x.sent, x.failed, pct(x.failRate)])} />}
    >
      <div className="gaa-scroll">
        <table className="t">
          <thead>
            <tr>
              <th scope="col">Email type</th>
              <th scope="col" className="r">Sent</th>
              <th scope="col" className="r">Failed</th>
              <th scope="col" className="r">Fail rate</th>
            </tr>
          </thead>
          <tbody>
            {e.map((x) => (
              <tr key={x.kind}>
                <th scope="row">{EMAIL_LABELS[x.kind]}</th>
                <td className="r">{num(x.sent)}</td>
                <td className="r">{num(x.failed)}</td>
                <td className="r muted">{pct(x.failRate)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="note">Brevo sends; a failure is a refused, timed-out or unreachable send.</p>
    </Card>
  );
}

async function RunsCard({ load }: { load: Promise<R> }) {
  const r = await load;
  if (!r.ok) return <CardError title="Trash purge runs" refCode={r.ref} />;
  const runs = r.data.runs.latest;
  return (
    <Card
      title="Trash purge runs"
      tools={<CsvMenu filename="trash_purge_runs.csv" columns={["run", "items_purged", "took_ms", "status"]} rows={runs.map((x) => [x.startedAt, x.items, x.ms, x.ok ? "done" : "failed"])} />}
    >
      {runs.length === 0 ? (
        <p className="muted">No runs recorded yet. The first one runs at {nextPurge()}.</p>
      ) : (
        <div className="gaa-scroll">
          <table className="t">
            <thead>
              <tr>
                <th scope="col">Run</th>
                <th scope="col" className="r">Items purged</th>
                <th scope="col" className="r">Took</th>
                <th scope="col" className="r">Status</th>
              </tr>
            </thead>
            <tbody>
              {runs.map((x) => (
                <tr key={x.startedAt}>
                  <th scope="row">{timeUtc(x.startedAt)}</th>
                  <td className="r">{x.ok ? num(x.items) : "—"}</td>
                  <td className="r">{x.ok ? duration(x.ms) : "—"}</td>
                  <td className="r">{x.ok ? "Done" : "Failed"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </Card>
  );
}

function CapBar({ label, used, cap }: { label: string; used: number; cap: number }) {
  const share = cap > 0 ? used / cap : 0;
  const p = Math.round(share * 100);
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
      <div style={{ display: "flex", justifyContent: "space-between", gap: 8 }}>
        <span style={{ fontWeight: 600 }}>{label}</span>
        <span className="num">
          {bytes(used)} <span className="muted">of {bytes(cap)}</span>
        </span>
      </div>
      <div className="gaa-cap" role="img" aria-label={`${label}: ${p}% of the cap used`}>
        <div className={share > 0.8 ? "hot" : undefined} style={{ width: `${Math.min(100, p)}%` }} />
        <span aria-hidden="true" />
      </div>
      <div className="note">{p}% used · alert line at 80%</div>
    </div>
  );
}

async function StorageCard({ load }: { load: Promise<R> }) {
  const r = await load;
  if (!r.ok) return <CardError title="Storage vs caps" refCode={r.ref} />;
  const s = r.data.storage;
  return (
    <Card
      title="Storage vs caps"
      tools={
        <CsvMenu
          filename="storage_vs_caps.csv"
          columns={["store", "used_bytes", "cap_bytes"]}
          rows={[
            ["uploads", s.uploadBytes, s.uploadCapBytes],
            ["database", s.databaseBytes, s.databaseCapBytes],
          ]}
        />
      }
    >
      <CapBar label="Uploads" used={s.uploadBytes} cap={s.uploadCapBytes} />
      <CapBar label="Database" used={s.databaseBytes} cap={s.databaseCapBytes} />
      <p className="note">
        {num(s.stickers)} stickers and {num(s.backgrounds)} backgrounds (cap {num(s.maxStickersPerUser)} stickers per person). Caps come from the
        server&apos;s ANALYTICS_UPLOAD_CAP_MB and ANALYTICS_DB_CAP_MB settings; the bar turns amber past 80%.
      </p>
    </Card>
  );
}

export default function Health({ user, view }: { user: unknown; view: View }) {
  const load = loadHealth(user, view);
  return (
    <>
      <div className="gaa-kpis">
        <Suspense fallback={KPIS.map((l) => <KpiSkeleton key={l} label={l} />)}>
          <HealthKpis load={load} view={view} />
        </Suspense>
      </div>
      <Suspense fallback={<CardSkeleton title="Failed logins and rate-limit hits per day" />}>
        <LoginsCard load={load} />
      </Suspense>
      <div className="gaa-two">
        <Suspense fallback={<CardSkeleton title="Email send failures" height={120} />}>
          <EmailCard load={load} />
        </Suspense>
        <Suspense fallback={<CardSkeleton title="Trash purge runs" height={120} />}>
          <RunsCard load={load} />
        </Suspense>
      </div>
      <Suspense fallback={<CardSkeleton title="Storage vs caps" height={120} />}>
        <StorageCard load={load} />
      </Suspense>
    </>
  );
}
