"use client";
import DashboardSearch from "@/app/components/DashboardSearch";
import QuickAddButton from "@/app/components/quickAdd/QuickAddButton";
import { DASH_COPY, subtitleFor } from "./dashboardCopy";
import { DASH_SUB } from "./dashClasses";

/**
 * Board 18 `.hd`: the accent bar (Classic only), "Today" and the wins subtitle, Search on the right.
 * R1: the Pomodoro button moved to the shell's top bar. The subtitle renders nothing until the today query has an
 * answer: a failure shows only in the wins strip.
 */
export default function DashboardHeader({ doneCount }: { doneCount: number | undefined }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-[14px]">
      <div className="flex items-start gap-3">
        <span aria-hidden="true" className="mt-1 h-[34px] w-1 shrink-0 rounded-full bg-[image:var(--abar)] [display:var(--dash-abar-display)]" />
        <div>
          <h1 className="bg-[image:var(--dash-title)] bg-clip-text text-transparent [font-family:var(--dash-f-head)] [font-weight:var(--dash-w-head)] [font-size:var(--dash-t-title)] leading-[1.15] [letter-spacing:var(--dash-ls-head)]">
            {DASH_COPY.title}
          </h1>
          <p className={`${DASH_SUB} min-h-5`}>{doneCount === undefined ? null : subtitleFor(doneCount)}</p>
        </div>
      </div>
      <div className="flex gap-2.5">
        <DashboardSearch />
        <QuickAddButton />
      </div>
    </div>
  );
}
