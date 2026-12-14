"use client";
import { Timer } from "lucide-react";
import { useTimer } from "@/hooks/useTimer";
import { openTimerDialog } from "@/lib/timerDialog";
import { DASH_CARD, DASH_CH, DASH_CS, DASH_SM } from "@/app/components/dashboard/dashClasses";

const mmss = (s: number) => `${String(Math.floor(s / 60)).padStart(2, "0")}:${String(Math.floor(s % 60)).padStart(2, "0")}`;

/** FEAT-16 Focus widget: the shared timer's time and today's rounds; Start opens the timer dialog. */
export default function FocusWidget() {
  const { timeLeft, isActive, completedFocusRounds } = useTimer();
  return (
    <section aria-labelledby="bw-focus" className={`${DASH_CARD} ${DASH_SM} h-full justify-between`}>
      <h2 id="bw-focus" className={DASH_CH}>
        Focus
      </h2>
      <p className="text-[28px] font-bold leading-none tabular-nums text-th-ink-hd" aria-live="off">
        {mmss(timeLeft)}
      </p>
      <div className="flex items-center justify-between gap-2">
        <span className={DASH_CS}>
          {isActive ? "Running" : "Focus"} · {completedFocusRounds} done
        </span>
        <button
          type="button"
          onClick={openTimerDialog}
          className="inline-flex min-h-11 items-center gap-1.5 rounded-[var(--dash-r-ctl)] border border-solid border-th-edge px-3 text-sm font-semibold text-th-ink-hd hover:bg-surface-sunken focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus-ring"
        >
          <Timer aria-hidden="true" className="size-4" />
          {isActive ? "Open" : "Start"}
        </button>
      </div>
    </section>
  );
}
