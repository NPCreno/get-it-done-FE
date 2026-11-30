"use client";
import { Suspense } from "react";
import MainLayout from "@/app/components/MainLayout";
import NotificationsView from "@/app/components/notifications/NotificationsView";

export default function NotificationsPage() {
  return (
    <MainLayout>
      {/* The tab lives in `?tab=` (useSearchParams). */}
      <Suspense fallback={null}>
        <NotificationsView />
      </Suspense>
    </MainLayout>
  );
}
