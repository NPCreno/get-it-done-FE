"use client";
import type { ComponentType } from "react";
import { Folder, List, SquareCheck, Timer } from "lucide-react";
import LoadError from "@/app/components/LoadError";
import { DASH_COPY } from "./dashboardCopy";
import type { DashboardData } from "./useDashboardData";

interface StatsRowProps {
  data: Pick<DashboardData, "summary" | "summaryState" | "dashboardData">;
}

/**
 * Board 18 `.stats`: 2 columns, 4 from 900 px (gap 10 / 20). Classic draws the tile on the page; Calm and Field
 * notes put the stat in a card. BUG-12: the wrapper only lifts; the rounded card draws the one hover shadow.
 */
function Stat({ icon: Icon, label, value, done }: { icon: ComponentType<{ className?: string; strokeWidth?: number }>; label: string; value: string; done?: boolean }) {
  return (
    <div className="h-full transform transition-transform duration-500 hover:-translate-y-1">
      <div className="flex h-full items-center gap-[14px] rounded-[var(--dash-r-card)] border-solid border-th-edge bg-dash-st-bg p-[var(--dash-st-p-sm)] [border-width:var(--dash-st-bw)] transition-shadow duration-300 hover:shadow-raised min-[900px]:p-[var(--dash-st-p)]">
        <span
          aria-hidden="true"
          className={`grid size-[52px] shrink-0 place-items-center rounded-[var(--dash-r-tile)] bg-th-tile-bg [box-shadow:var(--dash-shadow-card)] min-[900px]:size-16 ${done ? "text-completed" : "text-dash-icon"}`}
        >
          <Icon className="size-5" strokeWidth={2} />
        </span>
        <div>
          <p className="text-xs leading-4 text-th-ink-sub [font-weight:var(--dash-stl-w)] [letter-spacing:var(--dash-stl-ls)] [text-transform:var(--dash-stl-tt)]">
            {label}
          </p>
          <p className="text-th-ink-hd [font-family:var(--dash-stn-f)] [font-weight:var(--dash-stn-w)] [font-size:var(--dash-stn-s)] [line-height:var(--dash-stn-lh)]">
            {value}
          </p>
        </div>
      </div>
    </div>
  );
}

export default function StatsRow({ data }: StatsRowProps) {
  const { summary, summaryState, dashboardData } = data;
  const failed = summaryState.status === "error";
  const n = (v: number) => (failed ? "—" : String(v));
  return (
    <>
      {summaryState.status === "error" && (
        <LoadError widget="task summary" failure={summaryState.failure} onRetry={() => void summary.refetch()} retrying={summary.isFetching} />
      )}
      {summaryState.status === "ready" && summaryState.refreshFailure && (
        <LoadError
          widget="task summary"
          failure={summaryState.refreshFailure}
          onRetry={() => void summary.refetch()}
          retrying={summary.isFetching}
          variant="compact"
        />
      )}
      <div className="grid w-full grid-cols-2 gap-2.5 min-[900px]:grid-cols-4 min-[900px]:gap-5">
        <Stat icon={List} label={DASH_COPY.stats.all} value={n(dashboardData.all_tasks)} />
        <Stat icon={Timer} label={DASH_COPY.stats.todo} value={n(dashboardData.pending_tasks)} />
        <Stat icon={Folder} label={DASH_COPY.stats.projects} value={n(dashboardData.all_projects)} />
        <Stat icon={SquareCheck} label={DASH_COPY.stats.complete} value={n(dashboardData.complete_tasks)} done />
      </div>
    </>
  );
}
