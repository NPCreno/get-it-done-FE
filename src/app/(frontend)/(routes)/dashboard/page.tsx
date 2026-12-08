"use client";
import MainLayout from "@/app/components/MainLayout";
import DashboardView from "@/app/components/dashboard/DashboardView";
import NewLooksCard from "@/app/components/appearance/NewLooksCard";
import TodayPrompts from "@/app/components/prompts/TodayPrompts";
import { monthReviewHref } from "@/app/components/month/monthReviewRoute";

export default function DashboardPage() {
  return (
    <MainLayout>
      <DashboardView
        notice={<NewLooksCard />}
        prompt={(ctx) => <TodayPrompts {...ctx} />}
        monthReviewHref={monthReviewHref}
      />
    </MainLayout>
  );
}
