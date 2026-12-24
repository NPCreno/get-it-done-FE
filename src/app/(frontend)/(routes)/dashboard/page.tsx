"use client";
import { useEffect, useState } from "react";
import dynamic from "next/dynamic";
import DashboardView from "@/app/components/dashboard/DashboardView";
import NewLooksCard from "@/app/components/appearance/NewLooksCard";
import RecoveryNudge from "@/app/components/recovery/RecoveryNudge";
import TodayPrompts from "@/app/components/prompts/TodayPrompts";
import { monthReviewHref } from "@/app/components/month/monthReviewRoute";
import { usePreferences } from "@/lib/query/preferences";

// PERF-01: Bulletin mode's code (the canvas, widgets, stickers, drag and drop) loads only for accounts that use it,
// so Legacy Today doesn't download it. The loader stays up until it has arrived (no empty frame).
const loadBulletin = () => import("@/app/components/bulletin/BulletinView");
const BulletinView = dynamic(loadBulletin, { loading: () => null });

/** True once Bulletin's code is loaded (always false while `wanted` is false). */
function useBulletinCode(wanted: boolean): boolean {
  const [ready, setReady] = useState(false);
  useEffect(() => {
    if (!wanted) return;
    let live = true;
    const done = () => {
      if (live) setReady(true);
    };
    // A failed chunk load also ends the wait: BulletinView's own import then retries, or fails into the page's error
    // boundary, instead of the loader staying up.
    loadBulletin().then(done, done);
    return () => {
      live = false;
    };
  }, [wanted]);
  return ready;
}

export default function DashboardPage() {
  // FEAT-16: Legacy or Bulletin comes from the profile preference (null = legacy). If the preferences can't
  // load, the legacy dashboard shows.
  const prefs = usePreferences();
  const bulletin = prefs.data?.dashboardMode === "bulletin";
  const bulletinReady = useBulletinCode(bulletin);
  return (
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
      holdLoader={prefs.isPending || (bulletin && !bulletinReady)}
      bulletin={bulletin ? (ctx) => <BulletinView {...ctx} /> : undefined}
    />
  );
}
