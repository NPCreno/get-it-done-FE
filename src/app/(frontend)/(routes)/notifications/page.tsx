"use client";
import { Suspense } from "react";
import NotificationsView from "@/app/components/notifications/NotificationsView";

export default function NotificationsPage() {
  // The tab lives in `?tab=` (useSearchParams).
  return (
    <Suspense fallback={null}>
      <NotificationsView />
    </Suspense>
  );
}
