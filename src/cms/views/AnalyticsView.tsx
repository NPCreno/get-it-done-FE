import type { AdminViewServerProps } from "payload";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import "@/cms/analytics/analytics.css";
import { loadEngagement, loadFeedback, loadGrowth, loadHealth } from "@/cms/analytics/data";
import { timeUtc } from "@/cms/analytics/format";
import Engagement from "@/cms/analytics/sections/Engagement";
import Feedback, { KPI_QUERY } from "@/cms/analytics/sections/Feedback";
import Growth from "@/cms/analytics/sections/Growth";
import Health from "@/cms/analytics/sections/Health";
import Summary from "@/cms/analytics/sections/Summary";
import Shell, { AdminsOnly, StaleBanner } from "@/cms/analytics/ui/Shell";
import { addDays, parseView, utcToday, type View } from "@/cms/analytics/view";
import { isCmsAdmin } from "@/cms/roles";

type Meta = Promise<{ ok: true; data: { closedThrough: string | null } } | { ok: false }>;

async function Banner({ load, yesterday }: { load: Meta; yesterday: string }) {
  const r = await load;
  return r.ok ? <StaleBanner closedThrough={r.data.closedThrough} yesterday={yesterday} /> : null;
}

function primary(user: unknown, view: View): Meta {
  if (view.section === "engagement") return loadEngagement(user, view);
  if (view.section === "health") return loadHealth(user, view);
  if (view.section === "feedback") return loadFeedback(user, view, KPI_QUERY);
  return loadGrowth(user, view);
}

/**
 * ANL-01: `/admin/analytics/<section>` (design A "Console", detailed), a Payload custom view. Payload's own session
 * decides who sees it: signed out goes to the CMS login, an editor gets "Admins only" (no data is read), an admin
 * gets the pages. Every number is read on the server with the internal secret (lib/analytics/server.ts); the
 * browser never calls the BE's analytics routes. Aggregates only.
 */
export async function AnalyticsView({ initPageResult, params, searchParams }: AdminViewServerProps) {
  const user = initPageResult.req.user;
  if (!user) redirect("/admin/login?redirect=%2Fadmin%2Fanalytics");
  if (!isCmsAdmin(user)) return <AdminsOnly />;

  const today = utcToday();
  const sp = (searchParams ?? {}) as Record<string, string | string[] | undefined>;
  const view = parseView((params as { segments?: string[] } | undefined)?.segments, sp, today);
  const body =
    view.section === "growth" ? <Growth user={user} view={view} />
    : view.section === "engagement" ? <Engagement user={user} view={view} />
    : view.section === "health" ? <Health user={user} view={view} />
    : view.section === "feedback" ? <Feedback user={user} view={view} params={sp} />
    : <Summary user={user} view={view} />;

  return (
    <Shell
      user={user}
      view={view}
      today={today}
      updated={timeUtc(new Date().toISOString())}
      banner={
        <Suspense fallback={null}>
          <Banner load={primary(user, view)} yesterday={addDays(today, -1)} />
        </Suspense>
      }
    >
      {body}
    </Shell>
  );
}
