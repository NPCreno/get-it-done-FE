"use client";
import { Award } from "lucide-react";
import type { Streak } from "@/app/contracts/responses";
import { CardRefreshFailure, CardStatus, type CardLoad } from "./CardStatus";
import { DASH_COPY, streakProgressPct, streakProgressText, streakTitle } from "./dashboardCopy";
import { DASH_CARD, DASH_CH, DASH_CS, DASH_SM, DASH_SUB } from "./dashClasses";
import LegacyFlame, { flameStage } from "./LegacyFlame";
import { useWidgetSize, type WidgetSize } from "./widgetSize";

/** Past 7 days the card glows like the legacy counter (the keyframes are in globals.css). */
const GLOW = "border-th-streak-fire animate-fire-glow motion-reduce:animate-none";

/** One square per day of this week: did anything get done that day. */
export type StreakWeekDay = { date: string; day: string; done: boolean };

/**
 * FEAT-16g (detailed A): the streak on the bulletin, 3×4 at least so the whole flame shows. 3 columns: the flame,
 * the count and "days"; 4: plus the best run; 5–6: the flame on the left, "12 day streak", the best run and this
 * week's squares on the right. The flame is the legacy one (Rence's call): orange, flickering, real fire past 7.
 */
function BulletinStreak({ streak, load, size, week }: { streak: Streak | undefined; load: CardLoad; size: WidgetSize; week?: StreakWeekDay[] }) {
  const glow = streak && flameStage(streak.count) === "blaze";
  const side = size.w >= 5;
  const best = streak ? Math.max(streak.longest, streak.count) : 0;
  return (
    <section aria-labelledby="dash-streak" className={`${DASH_CARD} ${DASH_SM} relative min-h-0 ${glow ? GLOW : ""}`}>
      <h2 id="dash-streak" className={DASH_CH}>{DASH_COPY.streak.heading}</h2>
      {!streak ? (
        <CardStatus load={load} widget="productivity streak" />
      ) : side ? (
        <div className="flex min-h-0 flex-1 items-center gap-5">
          <div className="grid shrink-0 place-items-center">
            <LegacyFlame count={streak.count} size={112} />
          </div>
          <div className="flex min-w-0 flex-col gap-2">
            <p className="text-[22px] font-bold leading-7 text-th-ink-hd">
              {streak.count === 0 ? DASH_COPY.streak.emptyTitle : `${streak.count} day streak`}
            </p>
            {best > 0 && <p className={DASH_CS}>Best: {best} {best === 1 ? "day" : "days"}</p>}
            {week && week.length > 0 && (
              <div className="flex flex-col gap-1">
                <span className="text-[10px] font-semibold text-th-ink-sub">{DASH_COPY.trend.range}</span>
                <ul className="flex gap-1.5">
                  {week.map((d) => (
                    <li key={d.date} className="flex flex-col items-center gap-0.5">
                      <span aria-hidden="true" className={`size-5 rounded-[4px] ${d.done ? "bg-th-fire" : "border border-solid border-th-edge bg-transparent"}`} />
                      <span aria-hidden="true" className="text-[10px] text-th-ink-sub">{d.day.slice(0, 1)}</span>
                      <span className="sr-only">{`${d.day}: ${d.done ? "done" : "nothing done"}`}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        </div>
      ) : (
        <div className="flex min-h-0 flex-1 flex-col items-center justify-center gap-1 text-center">
          <LegacyFlame count={streak.count} size={size.w >= 4 ? 104 : 88} />
          {streak.count === 0 ? (
            <p className={`${DASH_SUB} mt-2`}>{DASH_COPY.streak.emptyTitle}</p>
          ) : (
            <p className="mt-2 flex items-baseline gap-1.5">
              <b className="text-[48px] font-bold leading-none text-th-ink-hd">{streak.count}</b>
              <span className="text-sm font-semibold text-th-ink-sub">{streak.count === 1 ? "day" : "days"}</span>
            </p>
          )}
          {size.w >= 4 && best > 0 && <p className={DASH_CS}>Best: {best} {best === 1 ? "day" : "days"}</p>}
        </div>
      )}
      <CardRefreshFailure load={load} widget="productivity streak" />
    </section>
  );
}


/** UX-07: the body fills the card under the heading and sits in its middle (the card stretches to its row). */
const STREAK_BODY = "flex w-full flex-1 flex-col items-center justify-center gap-2";

const SN = "text-th-ink-hd [font-family:var(--dash-sn-f)] [font-weight:var(--dash-sn-w)] [font-size:var(--dash-sn-s)] [line-height:var(--dash-sn-lh)]";

/**
 * Board 18 "Productivity Streak": the flame with the count badge, "5-Day Streak!", the "Longest yet" ribbon (only
 * when this run is the longest) and the progress to the next milestone ("2 more days to reach 7"; hidden when there
 * is none). A count of 0 draws the grey flame and "Start your streak today!".
 */
export default function StreakCard({ streak, load, week }: { streak: Streak | undefined; load: CardLoad; week?: StreakWeekDay[] }) {
  const size = useWidgetSize();
  if (size) return <BulletinStreak streak={streak} load={load} size={size} week={week} />;
  const progress = streak ? streakProgressText(streak.count, streak.nextMilestone) : null;
  return (
    <section
      aria-labelledby="dash-streak"
      className={`${DASH_CARD} ${DASH_SM} relative items-center gap-2 text-center ${streak && flameStage(streak.count) === "blaze" ? GLOW : ""}`}
    >
      <h2 id="dash-streak" className={`${DASH_CH} self-start`}>{DASH_COPY.streak.heading}</h2>
      {!streak ? (
        <CardStatus load={load} widget="productivity streak" />
      ) : streak.count === 0 ? (
        <div className={STREAK_BODY}>
          <div aria-hidden="true" className="relative grid size-[72px] place-items-center">
            <LegacyFlame count={0} size={60} />
          </div>
          <p className={SN}>{DASH_COPY.streak.emptyTitle}</p>
          <p className={DASH_SUB}>{DASH_COPY.streak.emptyBody}</p>
        </div>
      ) : (
        <div className={STREAK_BODY}>
          <div aria-hidden="true" className="relative grid size-[72px] place-items-center">
            <LegacyFlame count={streak.count} size={60} />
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
        </div>
      )}
      <CardRefreshFailure load={load} widget="productivity streak" />
    </section>
  );
}
