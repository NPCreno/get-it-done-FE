import Link from "next/link";
import { Suspense } from "react";
import { FEEDBACK_CATEGORIES } from "@/app/contracts/analytics";
import { markReadAction } from "../actions";
import { CATEGORY_LABELS, changeAbs, num, pct, rangeShort, shortDay } from "../format";
import { loadFeedback } from "../data";
import { viewHref, viewQuery, type View } from "../view";
import CsvMenu from "../ui/CsvMenu";
import { CardError, CardSkeleton, EmptyState, Kpi, KpiError, KpiSkeleton } from "../ui/parts";

export const INBOX_PAGE = 20;
type Category = (typeof FEEDBACK_CATEGORIES)[number];
export interface InboxFilter {
  cat: Category | null;
  q: string;
  page: number;
}

type Params = Record<string, string | string[] | undefined> | undefined;
const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);

/** `?cat=bug|idea|other&q=words&page=N` (bad values fall back to all / none / 1). */
export function parseInbox(params: Params): InboxFilter {
  const cat = one(params?.cat);
  const page = Number(one(params?.page));
  return {
    cat: (FEEDBACK_CATEGORIES as readonly string[]).includes(cat ?? "") ? (cat as Category) : null,
    q: (one(params?.q) ?? "").trim().slice(0, 100),
    page: Number.isInteger(page) && page > 0 && page < 10_000 ? page : 1,
  };
}

const query = (f: InboxFilter) => ({
  limit: String(INBOX_PAGE),
  offset: String((f.page - 1) * INBOX_PAGE),
  ...(f.cat ? { category: f.cat } : {}),
  ...(f.q ? { q: f.q } : {}),
});

/** The KPIs ignore the inbox's filters. */
export const KPI_QUERY = { limit: "1" };

async function FeedbackKpis({ user, view }: { user: unknown; view: View }) {
  const r = await loadFeedback(user, view, KPI_QUERY);
  const labels = ["New feedback", "Unread", "Bugs share"];
  if (!r.ok) return <>{labels.map((l) => <KpiError key={l} label={l} refCode={r.ref} />)}</>;
  const d = r.data;
  return (
    <>
      <Kpi label={`New feedback · ${rangeShort(view)}`} value={num(d.newInRange)} delta={changeAbs(d.newInRange, d.previousNewInRange)} />
      <Kpi label="Unread" value={num(d.unread)} sub="All time" />
      <Kpi label="Bugs share" value={pct(d.counts.all > 0 ? d.counts.bug / d.counts.all : null)} sub={`${num(d.counts.bug)} of ${num(d.counts.all)} in this range`} />
    </>
  );
}

async function Inbox({ user, view, f }: { user: unknown; view: View; f: InboxFilter }) {
  const r = await loadFeedback(user, view, query(f));
  if (!r.ok) return <CardError title="Inbox" refCode={r.ref} />;
  const d = r.data;
  const href = (next: Partial<InboxFilter>) => {
    const g = { ...f, ...next };
    return viewHref("feedback", view, { cat: g.cat ?? undefined, q: g.q || undefined, page: g.page > 1 ? String(g.page) : undefined });
  };
  const first = d.total === 0 ? 0 : (f.page - 1) * INBOX_PAGE + 1;
  const last = (f.page - 1) * INBOX_PAGE + d.items.length;
  const chips: { cat: Category | null; label: string; n: number }[] = [
    { cat: null, label: "All", n: d.counts.all },
    ...FEEDBACK_CATEGORIES.map((c) => ({ cat: c, label: CATEGORY_LABELS[c], n: d.counts[c] })),
  ];
  return (
    <section className="gaa-card" aria-labelledby="gaa-inbox">
      <div className="top">
        <h2 id="gaa-inbox">Inbox</h2>
        <div className="tools">
          <CsvMenu
            filename={`feedback_${d.range.from}_${d.range.to}.csv`}
            columns={["date", "category", "message", "read"]}
            rows={d.items.map((i) => [i.createdAt.slice(0, 10), i.category, i.message, i.read ? "yes" : "no"])}
          />
        </div>
      </div>
      <div style={{ display: "flex", flexWrap: "wrap", gap: 12, justifyContent: "space-between", alignItems: "center" }}>
        <nav aria-label="Category" style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
          {chips.map((c) => (
            <Link key={c.label} className="gaa-chip" href={href({ cat: c.cat, page: 1 })} aria-current={f.cat === c.cat ? "true" : undefined}>
              {c.label} {num(c.n)}
            </Link>
          ))}
        </nav>
        <form method="get" action="/admin/analytics/feedback" role="search" style={{ display: "flex", gap: 8, alignItems: "center" }}>
          {Array.from(new URLSearchParams(viewQuery(view, { cat: f.cat ?? undefined })).entries()).map(([k, v]) => (
            <input key={k} type="hidden" name={k} value={v} />
          ))}
          <label className="muted" style={{ display: "flex", gap: 8, alignItems: "center" }}>
            Search
            <input type="search" name="q" defaultValue={f.q} placeholder="Words in message" maxLength={100} />
          </label>
          <button type="submit" className="gaa-btn small">
            Search
          </button>
        </form>
      </div>
      {d.items.length === 0 ? (
        <EmptyState
          title={f.q || f.cat ? "Nothing matches" : "No feedback in this range"}
          text={f.q || f.cat ? "Try another word or category." : "New messages from the Feedback page show here."}
          action={f.q || f.cat ? { href: href({ cat: null, q: "", page: 1 }), label: "Clear filters" } : undefined}
        />
      ) : (
        <div className="gaa-scroll">
          <table className="t">
            <thead>
              <tr>
                <th scope="col" style={{ width: "14%" }}>Category</th>
                <th scope="col">Message</th>
                <th scope="col" className="r" style={{ width: "12%" }}>Date</th>
                <th scope="col" className="r" style={{ width: "14%" }}>
                  <span className="sr">Read</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {d.items.map((i) => (
                <tr key={i.id}>
                  <td>
                    <span style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
                      <i className={`gaa-dot${i.read ? "" : " unread"}`} aria-hidden="true" />
                      <span className="gaa-tag">{CATEGORY_LABELS[i.category]}</span>
                    </span>
                  </td>
                  <td style={{ fontWeight: i.read ? 400 : 600 }}>
                    {i.message}
                    {!i.read && <span className="sr"> (unread)</span>}
                  </td>
                  <td className="r muted" style={{ whiteSpace: "nowrap" }}>
                    {shortDay(i.createdAt.slice(0, 10))}
                  </td>
                  <td className="r">
                    {i.read ? (
                      <span className="muted">Read</span>
                    ) : (
                      <form action={markReadAction}>
                        <input type="hidden" name="id" value={i.id} />
                        <button type="submit" className="gaa-btn small">
                          Mark read
                        </button>
                      </form>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <div style={{ display: "flex", flexWrap: "wrap", gap: 8, justifyContent: "space-between", alignItems: "center" }}>
        <p className="note">Category, message and date only. The sender is never shown with the message.</p>
        <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
          <span className="muted num">
            {first}–{last} of {num(d.total)}
          </span>
          {f.page > 1 && (
            <Link className="gaa-btn small" href={href({ page: f.page - 1 })}>
              Previous
            </Link>
          )}
          {last < d.total && (
            <Link className="gaa-btn small" href={href({ page: f.page + 1 })}>
              Next
            </Link>
          )}
        </div>
      </div>
    </section>
  );
}

export default function Feedback({ user, view, params }: { user: unknown; view: View; params: Params }) {
  const f = parseInbox(params);
  return (
    <>
      <div className="gaa-kpis">
        <Suspense fallback={["New feedback", "Unread", "Bugs share"].map((l) => <KpiSkeleton key={l} label={l} />)}>
          <FeedbackKpis user={user} view={view} />
        </Suspense>
      </div>
      <Suspense fallback={<CardSkeleton title="Inbox" height={320} />}>
        <Inbox user={user} view={view} f={f} />
      </Suspense>
    </>
  );
}
