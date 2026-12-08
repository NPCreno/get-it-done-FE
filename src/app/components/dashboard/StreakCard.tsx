"use client";
import { Award } from "lucide-react";
import type { Streak } from "@/app/contracts/responses";
import { CardRefreshFailure, CardStatus, type CardLoad } from "./CardStatus";
import { DASH_COPY, streakProgressPct, streakProgressText, streakTitle } from "./dashboardCopy";
import { DASH_CARD, DASH_CH, DASH_CS, DASH_SM, DASH_SUB } from "./dashClasses";

/** Board 18's flame (24 × 24, filled with currentColor). */
function Flame() {
  return (
    <svg viewBox="0 0 24 24" width="60" height="60" fill="currentColor" aria-hidden="true">
      <path d="M12 2c1 3.5 5 6 5 11a5 5 0 0 1-10 0c0-2 1-3.5 2-4.5 0 2 1 3 2 3 0-3-1-5 1-9.5z" />
    </svg>
  );
}

const SN = "text-th-ink-hd [font-family:var(--dash-sn-f)] [font-weight:var(--dash-sn-w)] [font-size:var(--dash-sn-s)] [line-height:var(--dash-sn-lh)]";

/**
 * Board 18 "Productivity Streak": the flame with the count badge, "5-Day Streak!", the "Longest yet" ribbon (only
 * when this run is the longest) and the progress to the next milestone ("2 more days to reach 7"; hidden when there
 * is none). A count of 0 draws the grey flame and "Start your streak today!".
 */
export default function StreakCard({ streak, load }: { streak: Streak | undefined; load: CardLoad }) {
  const progress = streak ? streakProgressText(streak.count, streak.nextMilestone) : null;
  return (
    <section aria-labelledby="dash-streak" className={`${DASH_CARD} ${DASH_SM} relative items-center gap-2 text-center`}>
      <h2 id="dash-streak" className={`${DASH_CH} self-start`}>{DASH_COPY.streak.heading}</h2>
      {!streak ? (
        <CardStatus load={load} widget="productivity streak" />
      ) : streak.count === 0 ? (
        <>
          <div aria-hidden="true" className="relative grid size-[72px] place-items-center text-dash-strong">
            <Flame />
          </div>
          <p className={SN}>{DASH_COPY.streak.emptyTitle}</p>
          <p className={DASH_SUB}>{DASH_COPY.streak.emptyBody}</p>
        </>
      ) : (
        <>
          <div aria-hidden="true" className="relative grid size-[72px] place-items-center text-th-fire">
            <Flame />
            <span className="absolute -right-1.5 -top-1 size-[30px] rounded-full bg-[color:var(--chart-5)] text-[14px] font-extrabold leading-[30px] text-dash-on-badge [font-family:var(--dash-f-body)]">
              {streak.count}
            </span>
          </div>
          <p className={SN}>{streakTitle(streak.count)}</p>
          {streak.isLongest && (
            <span className="inline-flex min-h-[26px] items-center gap-1.5 rounded-full bg-dash-hi px-2.5 text-xs font-extrabold text-dash-on-hi">
              <Award aria-hidden="true" strokeWidth={2} className="size-3.5" />
              {DASH_COPY.streak.longest}
            </span>
          )}
          {progress && (
            <>
              <div aria-hidden="true" className="h-2.5 w-full overflow-hidden rounded-full bg-dash-h0">
                <span className="block h-full rounded-full bg-th-fire" style={{ width: `${streakProgressPct(streak.count, streak.nextMilestone)}%` }} />
              </div>
              <p className={DASH_CS}>{progress}</p>
            </>
          )}
        </>
      )}
      <CardRefreshFailure load={load} widget="productivity streak" />
    </section>
  );
}
