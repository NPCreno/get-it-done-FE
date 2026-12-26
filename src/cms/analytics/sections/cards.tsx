import type { Engagement, FeedbackPage, Growth } from "@/app/contracts/analytics";
import { CATEGORY_LABELS, shortDay } from "../format";
import { utcToday, viewHref, type View } from "../view";
import Chart from "../ui/Chart";
import CsvMenu from "../ui/CsvMenu";
import SignupsChart from "../ui/SignupsChart";
import { Card, CardError, EmptyState, Legend } from "../ui/parts";

type R<T> = { ok: true; data: T } | { ok: false; ref: string };
const file = (name: string, r: { from: string; to: string }) => `${name}_${r.from}_${r.to}.csv`;
const partial = (to: string) => to === utcToday();

/** Signups per day: Summary (with a Growth link) and Growth (with Day / Week). */
export async function SignupsCard({ load, view, onGrowth = false }: { load: Promise<R<Growth>>; view: View; onGrowth?: boolean }) {
  const r = await load;
  const title = onGrowth ? "Signups" : "Signups per day";
  if (!r.ok) return <CardError title={title} refCode={r.ref} />;
  const g = r.data;
  const prev = g.previousSeries;
  const csv = (
    <CsvMenu
      filename={file("signups_per_day", g.range)}
      columns={["date", "signups"]}
      rows={g.series.map((d) => [d.date, d.signups])}
      prev={prev ? prev.map((d) => [d.date, d.signups]) : null}
    />
  );
  const none = g.totals.users === 0 && g.totals.usersAtStart === 0 && g.totals.signupsInRange === 0;
  return (
    <Card title={title} links={onGrowth ? undefined : [{ href: viewHref("growth", view), label: "Growth" }]} tools={csv}>
      {none ? (
        <EmptyState title="No data yet" text="Numbers start after the first signup. Closed days are added every night." />
      ) : (
        <>
          <Legend items={[{ label: "This period", tone: "acc" }, ...(prev ? [{ label: "Previous", tone: "prev" as const }] : [])]} />
          <SignupsChart
            toggle={onGrowth}
            dates={g.series.map((d) => d.date)}
            values={g.series.map((d) => d.signups)}
            prevDates={prev ? prev.map((d) => d.date) : null}
            prevValues={prev ? prev.map((d) => d.signups) : null}
            partialLast={partial(g.range.to)}
          />
        </>
      )}
    </Card>
  );
}

/** DAU · WAU · MAU: Summary ("Active users") and Engagement. */
export async function ActiveUsersCard({ load, view, onEngagement = false }: { load: Promise<R<Engagement>>; view: View; onEngagement?: boolean }) {
  const r = await load;
  const title = onEngagement ? "DAU · WAU · MAU" : "Active users";
  if (!r.ok) return <CardError title={title} refCode={r.ref} />;
  const e = r.data;
  const seen = e.series.some((d) => d.dau !== null || d.mau !== null);
  return (
    <Card
      title={title}
      links={onEngagement ? undefined : [{ href: viewHref("engagement", view), label: "Engagement" }]}
      tools={
        <CsvMenu
          filename={file("active_users", e.range)}
          columns={["date", "dau", "wau", "mau"]}
          rows={e.series.map((d) => [d.date, d.dau, d.wau, d.mau])}
          prev={e.previousSeries ? e.previousSeries.map((d) => [d.date, d.dau, d.wau, d.mau]) : null}
        />
      }
    >
      {!seen ? (
        <EmptyState title="No data yet" text="Counting started with this release: each day adds a point. WAU and MAU are kept for the newest days only." />
      ) : (
        <>
          <Legend items={[{ label: "DAU", tone: "acc" }, { label: "WAU", tone: "txt2" }, { label: "MAU", tone: "chart" }]} />
          <Chart
            label="Daily, weekly and monthly active users"
            dates={e.series.map((d) => d.date)}
            partialLast={partial(e.range.to)}
            series={[
              { name: "DAU", values: e.series.map((d) => d.dau), tone: "acc" },
              { name: "WAU", values: e.series.map((d) => d.wau), tone: "txt2" },
              { name: "MAU", values: e.series.map((d) => d.mau), tone: "chart" },
            ]}
          />
          <p className="note">WAU and MAU are only known from the day counting started, and only for the newest two days of a closed period.</p>
        </>
      )}
    </Card>
  );
}

/** Summary's latest three. */
export async function LatestFeedbackCard({ load, view }: { load: Promise<R<FeedbackPage>>; view: View }) {
  const r = await load;
  if (!r.ok) return <CardError title="Latest feedback" refCode={r.ref} />;
  const f = r.data;
  return (
    <Card
      title="Latest feedback"
      links={[{ href: viewHref("feedback", view), label: "Inbox" }]}
      tools={
        <CsvMenu
          filename={file("latest_feedback", f.range)}
          columns={["date", "category", "message"]}
          rows={f.items.map((i) => [i.createdAt.slice(0, 10), i.category, i.message])}
        />
      }
    >
      {f.items.length === 0 ? (
        <EmptyState title="No feedback in this range" text="New messages from the Feedback page show here." />
      ) : (
        <div className="gaa-scroll">
          <table className="t">
            <thead>
              <tr>
                <th scope="col" style={{ width: "14%" }}>Category</th>
                <th scope="col">Message</th>
                <th scope="col" className="r" style={{ width: "12%" }}>Date</th>
              </tr>
            </thead>
            <tbody>
              {f.items.map((i) => (
                <tr key={i.id}>
                  <td>
                    <span className="gaa-tag">{CATEGORY_LABELS[i.category]}</span>
                  </td>
                  <td style={{ fontWeight: i.read ? 400 : 600 }}>{i.message}</td>
                  <td className="r muted" style={{ whiteSpace: "nowrap" }}>
                    {shortDay(i.createdAt.slice(0, 10))}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <p className="note">Sender is never stored with the message.</p>
    </Card>
  );
}
