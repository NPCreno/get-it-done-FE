"use client";
import MainLayout from "@/app/components/MainLayout";
import DashboardView from "@/app/components/dashboard/DashboardView";
import BulletinView from "@/app/components/bulletin/BulletinView";
import NewLooksCard from "@/app/components/appearance/NewLooksCard";
import RecoveryNudge from "@/app/components/recovery/RecoveryNudge";
import TodayPrompts from "@/app/components/prompts/TodayPrompts";
import { monthReviewHref } from "@/app/components/month/monthReviewRoute";
import { usePreferences } from "@/lib/query/preferences";

export default function DashboardPage() {
  // FEAT-16: Legacy or Bulletin comes from the profile preference (null = legacy). If the preferences can't
  // load, the legacy dashboard shows.
  const prefs = usePreferences();
  const bulletin = prefs.data?.dashboardMode === "bulletin";
  return (
    <MainLayout wide={bulletin}>
      <DashboardView
        notice={
          <>
            <NewLooksCard />
            {/* FEAT-12: no usable recovery codes yet. Never in /demo (DemoBody passes no notice). */}
            <RecoveryNudge />
          </>
        }
        prompt={(ctx) => <TodayPrompts {...ctx} />}
        monthReviewHref={monthReviewHref}
        holdLoader={prefs.isPending}
        bulletin={bulletin ? (ctx) => <BulletinView {...ctx} /> : undefined}
      />
    </MainLayout>
  );
}
