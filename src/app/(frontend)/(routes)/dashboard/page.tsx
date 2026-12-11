"use client";
import MainLayout from "@/app/components/MainLayout";
import DashboardView from "@/app/components/dashboard/DashboardView";
import NewLooksCard from "@/app/components/appearance/NewLooksCard";
import RecoveryNudge from "@/app/components/recovery/RecoveryNudge";
import TodayPrompts from "@/app/components/prompts/TodayPrompts";
import { monthReviewHref } from "@/app/components/month/monthReviewRoute";

export default function DashboardPage() {
  return (
    <MainLayout>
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
      />
    </MainLayout>
  );
}
