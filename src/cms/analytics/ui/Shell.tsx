import Link from "next/link";
import { Suspense, type ReactNode } from "react";
import { loadUnread } from "../data";
import { SECTION_LABELS, SECTIONS, viewHref, type Section, type View } from "../view";
import Controls, { RefreshButton, SectionPicker } from "./Controls";

const ICONS: Record<Section, ReactNode> = {
  summary: <path d="M3 11l9-7 9 7v9H3z" />,
  growth: <path d="M3 17l6-6 4 4 8-8" />,
  engagement: (
    <>
      <circle cx="12" cy="12" r="8" />
      <path d="M12 8v4l3 2" />
    </>
  ),
  health: <path d="M3 12h4l2-5 4 10 2-5h6" />,
  feedback: <path d="M4 5h16v11H8l-4 4z" />,
};

async function UnreadBadge({ user }: { user: unknown }) {
  const r = await loadUnread(user);
  if (!r.ok || r.data.unread === 0) return null;
  return (
    <span className="gaa-badge">
      {r.data.unread}
      <span className="sr"> unread</span>
    </span>
  );
}

/**
 * ANL-01: the page frame of design A: sidebar (an icon rail below 1100 px, a section picker below 768 px), the
 * page header with the privacy pills and the range controls. It renders at once; cards stream in.
 */
export default function Shell({
  user,
  view,
  today,
  updated,
  banner,
  children,
}: {
  user: unknown;
  view: View;
  today: string;
  updated: string;
  banner?: ReactNode;
  children: ReactNode;
}) {
  const title = SECTION_LABELS[view.section];
  return (
    <div className="gaa">
      <nav className="gaa-nav" aria-label="Analytics sections">
        <Link className="gaa-brand" href={viewHref("summary", view)}>
          <i aria-hidden="true" />
          <span className="label">Get It Done · Admin</span>
        </Link>
        <ul>
          {SECTIONS.map((s) => (
            <li key={s}>
              <Link className="item" href={viewHref(s, view)} aria-current={s === view.section ? "page" : undefined}>
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  {ICONS[s]}
                </svg>
                <span className="label">{SECTION_LABELS[s]}</span>
                {s === "feedback" && (
                  <Suspense fallback={null}>
                    <UnreadBadge user={user} />
                  </Suspense>
                )}
              </Link>
            </li>
          ))}
        </ul>
        <div className="foot">
          <span>Visible to Payload admins only</span>
          <Link href="/admin">Back to the CMS</Link>
        </div>
      </nav>
      <main className="gaa-main" id="analytics-main">
        <header className="gaa-head">
          <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
            <SectionPicker section={view.section} options={SECTIONS.map((s) => ({ value: s, label: SECTION_LABELS[s], href: viewHref(s, view) }))} />
            <h1>{title}</h1>
            <span className="gaa-pill">
              <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" aria-hidden="true">
                <rect x="5" y="11" width="14" height="10" rx="2" />
                <path d="M8 11V7a4 4 0 0 1 8 0v4" />
              </svg>
              Aggregate only · groups under 5 show as &lt;5
            </span>
          </div>
          <Controls section={view.section} view={view} today={today} updated={updated} />
        </header>
        {banner}
        {children}
      </main>
    </div>
  );
}

/**
 * Shown when the nightly totals are behind (the last closed day isn't yesterday): the daily rollup didn't run.
 * Refresh now reloads, which runs it.
 */
export function StaleBanner({ closedThrough, yesterday }: { closedThrough: string | null; yesterday: string }) {
  if (closedThrough === null || closedThrough >= yesterday) return null;
  const days = Math.round((Date.parse(`${yesterday}T00:00:00Z`) - Date.parse(`${closedThrough}T00:00:00Z`)) / 86_400_000);
  return (
    <div className="gaa-banner" role="status">
      <span>
        <b>Daily totals are {days} day{days === 1 ? "" : "s"} behind.</b> <span className="muted">The nightly roll-up didn&apos;t run; today&apos;s numbers are live.</span>
      </span>
      <RefreshButton label="Refresh now" />
    </div>
  );
}

/** For a signed-in CMS editor who isn't an admin. No data is read. */
export function AdminsOnly() {
  return (
    <div className="gaa gaa-only">
      <div>
        <h1>Admins only</h1>
        <p className="muted">This page is for people invited as admins in Payload. Ask an admin to change your role.</p>
        <Link className="gaa-btn" href="/admin">
          Back to the CMS
        </Link>
      </div>
    </div>
  );
}
