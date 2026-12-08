"use client";
import { useEffect, useId, useState } from "react";
import { useRouter } from "next/navigation";
import { X } from "lucide-react";
import { Button } from "@/app/components/ui/button";
import { Card } from "@/app/components/ui/display";
import type { DashboardPromptContext } from "@/app/components/dashboard/DashboardView";
import { WRAP_COPY } from "@/app/components/dashboard/wrapCopy";
import { MONTH_REVIEW_COPY, monthCardTitle } from "@/app/components/month/monthReviewCopy";
import { monthReviewHref } from "@/app/components/month/monthReviewRoute";
import { shiftMonth } from "@/lib/localDay";
import { usePreferences, useSetMonthReviewSeen } from "@/lib/query/preferences";
import { useReviewMonth } from "@/lib/query/queries";
import { isUserFacing } from "@/lib/apiClient";
import { failureOf } from "@/lib/query/unwrap";
import {
  devHourOverride,
  eveningPromptDue,
  markWrapPromptSeen,
  monthCardDue,
  monthReviewUnseen,
  pickPrompt,
  readWrapPromptSeen,
} from "@/lib/todayPrompts";
import { browserTimeZone, localParts } from "@/lib/whenLabel";

function browserStorage() {
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

/** The local hour, rechecked every minute (and `?hour=` in development, plan 57b §9). */
function useLocalHour(tz: string): number | null {
  const [hour, setHour] = useState<number | null>(null);
  useEffect(() => {
    const read = () =>
      setHour(devHourOverride(window.location.search, process.env.NODE_ENV === "production") ?? localParts(new Date(), tz).hour);
    read();
    const timer = setInterval(read, 60_000);
    return () => clearInterval(timer);
  }, [tz]);
  return hour;
}

/**
 * RD-5 (plan 57b §2 "Evening prompt", §4 "First visit of the month"): the card above Today's stats row. Not drawn
 * on board 19 ("a small card, not a modal"): the kit `Card`. The month card wins when both qualify. Signed-in only
 * (`/dashboard` passes it to `DashboardView`; /demo doesn't), so it may read the preferences.
 */
export default function TodayPrompts({ today, todayDate, openWrap, wrapOpens, toast }: DashboardPromptContext) {
  const router = useRouter();
  const titleId = useId();
  const tz = browserTimeZone();
  const currentMonth = todayDate.slice(0, 7);
  const previousMonth = shiftMonth(currentMonth, -1);

  // Month card: ask for last month only when the account hasn't seen this month's card.
  const prefs = usePreferences();
  const seenMonth = prefs.isSuccess ? prefs.data.monthReviewSeen : undefined;
  const review = useReviewMonth(previousMonth, { enabled: monthReviewUnseen(seenMonth, currentMonth) });
  const previousTotal = review.data?.month === previousMonth ? review.data.total : undefined;
  const setSeen = useSetMonthReviewSeen();

  // Evening prompt: the device's "seen" date, read after mount (localStorage is browser-only).
  const hour = useLocalHour(tz);
  const [seenDate, setSeenDate] = useState<string | null | undefined>(undefined);
  useEffect(() => setSeenDate(readWrapPromptSeen(browserStorage(), todayDate)), [todayDate]);
  useEffect(() => {
    if (wrapOpens === 0) return;
    markWrapPromptSeen(browserStorage(), todayDate);
    setSeenDate(todayDate);
  }, [wrapOpens, todayDate]);

  const evening =
    hour !== null &&
    seenDate !== undefined &&
    !!today &&
    eveningPromptDue({ hour, plannedCount: today.plannedCount, today: todayDate, seenDate });
  const which = pickPrompt(monthCardDue({ monthReviewSeen: seenMonth, currentMonth, previousTotal }), evening);
  if (which === null) return null;

  const markMonthSeen = () =>
    setSeen.mutateAsync(currentMonth).catch((e) => {
      if (isUserFacing(failureOf(e))) toast.show({ title: MONTH_REVIEW_COPY.card.saveFailed, tone: "error" });
    });

  const copy =
    which === "month"
      ? { title: monthCardTitle(previousMonth), body: MONTH_REVIEW_COPY.card.body, action: MONTH_REVIEW_COPY.card.action }
      : { title: WRAP_COPY.evening.title, body: WRAP_COPY.evening.body, action: WRAP_COPY.evening.action };

  const act = () => {
    if (which === "month") {
      void markMonthSeen();
      router.push(monthReviewHref(previousMonth, true));
    } else {
      openWrap();
    }
  };

  const dismiss = () => {
    if (which === "month") {
      void markMonthSeen();
    } else {
      markWrapPromptSeen(browserStorage(), todayDate);
      setSeenDate(todayDate);
    }
  };

  return (
    <Card as="section" aria-labelledby={titleId} className="flex items-start gap-3 p-4 font-body min-[600px]:items-center">
      <div className="flex min-w-0 flex-1 flex-col gap-3 min-[600px]:flex-row min-[600px]:items-center min-[600px]:justify-between">
        <div className="flex min-w-0 flex-col gap-1">
          <h2 id={titleId} className="font-heading text-base leading-6 [font-weight:var(--w-heading)]">
            {copy.title}
          </h2>
          <p className="text-sm leading-5 text-secondary">{copy.body}</p>
        </div>
        <Button className="self-start min-[600px]:self-auto" onClick={act}>
          {copy.action}
        </Button>
      </div>
      <Button variant="ghost" size="icon" aria-label={WRAP_COPY.evening.dismiss} className="-my-1.5 -mr-1.5 shrink-0" onClick={dismiss}>
        <X aria-hidden="true" strokeWidth={2} />
      </Button>
    </Card>
  );
}
