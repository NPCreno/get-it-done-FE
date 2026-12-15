"use client";
import type { RefObject } from "react";
import { Award, Check, Plus } from "lucide-react";
import { DailySegments } from "@/app/components/ui/display";
import type { Streak, Today } from "@/app/contracts/responses";
import { CardStatus, type CardLoad } from "./CardStatus";
import { DASH_COPY, milestoneNote, ofPlannedText } from "./dashboardCopy";
import { DASH_BTN, DASH_CARD, DASH_CH } from "./dashClasses";

/**
 * Board 18 "Today's wins": done of planned (one segment per planned task), a chip per task finished today (newest
 * first), the one-time milestone note, and (RD-5) "Wrap up the day". A brand-new account (no tasks at all) gets
 * the board's invitation instead. From 900 px it is one row: `auto 1fr auto`.
 */
interface WinsStripProps {
  today: Today | undefined;
  streak: Streak | undefined;
  todayLoad: CardLoad;
  /** The summary says the account has no tasks at all (board 18 "brand-new account"). */
  brandNew: boolean;
  onAddFirst: () => void;
  /** RD-5 (board 19) "Wrap up the day": opens the dialog. Omitted, the button renders nothing. */
  onWrapUp?: () => void;
  /** The "Wrap up the day" button, for the dialog's focus fallback. */
  wrapButtonRef?: RefObject<HTMLButtonElement | null>;
}

const SEGMENTS = "gap-[5px]";
const SEGMENT = "h-2.5";

function Count({ n, tail }: { n: number; tail: string }) {
  return (
    <p className="flex items-baseline gap-2">
      <b className="leading-none text-th-ink-hd [font-family:var(--dash-wn-f)] [font-weight:var(--dash-wn-w)] [font-size:var(--dash-wn-s)]">{n}</b>
      <span className="font-bold text-th-ink-sub">{tail}</span>
    </p>
  );
}

export default function WinsStrip({ today, streak, todayLoad, brandNew, onAddFirst, onWrapUp, wrapButtonRef }: WinsStripProps) {
  const settled = todayLoad.state.status === "ready" || todayLoad.state.status === "empty";
  return (
    <section
      aria-labelledby="dash-wins"
      className={`${DASH_CARD} grid gap-[14px] p-4 min-[900px]:grid-cols-[auto_minmax(0,1fr)_auto] min-[900px]:items-center min-[900px]:gap-[26px] min-[900px]:px-[22px] min-[900px]:py-[18px]`}
    >
      {brandNew ? (
        <>
          <div className="flex min-w-[190px] flex-col gap-2">
            <h2 id="dash-wins" className={DASH_CH}>{DASH_COPY.wins.heading}</h2>
            <Count n={0} tail={DASH_COPY.wins.soFar} />
            {/* The board draws three empty segments for a brand-new account. */}
            <DailySegments done={0} total={3} className={SEGMENTS} segmentClassName={SEGMENT} offClassName="bg-dash-h0" />
          </div>
          <p className="text-[15px] leading-[22px] text-th-ink-sub">{DASH_COPY.wins.firstWin}</p>
          <button type="button" className={DASH_BTN} onClick={onAddFirst}>
            <Plus aria-hidden="true" strokeWidth={2} />
            {DASH_COPY.wins.addFirst}
          </button>
        </>
      ) : !settled || !today ? (
        <>
          <h2 id="dash-wins" className={DASH_CH}>{DASH_COPY.wins.heading}</h2>
          <div className="min-w-0 min-[900px]:col-span-2">
            <CardStatus load={todayLoad} widget="today's wins" minHeight={64} />
          </div>
        </>
      ) : (
        <>
          <div className="flex min-w-[190px] flex-col gap-2">
            <h2 id="dash-wins" className={DASH_CH}>{DASH_COPY.wins.heading}</h2>
            <Count n={today.doneCount} tail={ofPlannedText(today.plannedCount)} />
            <DailySegments
              done={today.doneCount}
              total={Math.max(today.plannedCount, today.doneCount)}
              className={SEGMENTS}
              segmentClassName={SEGMENT}
              offClassName="bg-dash-h0"
            />
          </div>
          <div className="flex min-w-0 flex-col gap-2.5">
            {streak?.newMilestoneToday && streak.count > 0 && (
              <div role="status" className="flex items-center gap-2.5 rounded-[calc(var(--dash-r-card)-4px)] bg-dash-hi px-3 py-2.5 text-sm leading-5 text-dash-on-hi">
                <Award aria-hidden="true" className="size-5 shrink-0" strokeWidth={2} />
                <span>
                  <b className="font-extrabold">{milestoneNote(streak.count, streak.isLongest).lead}</b>
                  {milestoneNote(streak.count, streak.isLongest).tail}
                </span>
              </div>
            )}
            {today.doneToday.length > 0 && (
              <ul aria-label={DASH_COPY.wins.listLabel} className="flex flex-wrap gap-2">
                {today.doneToday.map((d) => (
                  <li key={d.task_id} className="inline-flex min-h-[30px] items-center gap-1.5 rounded-[var(--bb-chip-r,999px)] bg-surface px-3 text-[13px] font-semibold text-th-ink-hd">
                    <span aria-hidden="true" className="grid size-4 shrink-0 place-items-center rounded-full bg-completed text-on-completed">
                      <Check className="size-2.5" strokeWidth={4} />
                    </span>
                    {d.title}
                  </li>
                ))}
              </ul>
            )}
          </div>
          {onWrapUp ? (
            <button ref={wrapButtonRef} type="button" onClick={onWrapUp} className={`${DASH_BTN} !bg-none !bg-surface-raised !text-th-ink-hd border border-solid !border-dash-strong !shadow-none`}>
              {DASH_COPY.wins.wrapUp}
            </button>
          ) : null}
        </>
      )}
    </section>
  );
}
