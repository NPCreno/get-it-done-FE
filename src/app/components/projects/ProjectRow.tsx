import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { ProgressBar } from "@/app/components/ui/display";
import type { ProjectOverviewRow } from "@/app/contracts/responses";
import { cn } from "@/lib/utils";
import { rowMeta } from "./projectCopy";

/** Board 08's type steps. */
export const LABEL_H = "font-heading [font-weight:var(--w-heading)] text-base leading-[22px]";
export const HEADING = "font-heading [font-weight:var(--w-heading)] text-xl leading-[26px] tracking-[-.01em]";
export const META = "flex flex-wrap gap-x-3 gap-y-1 text-sm leading-5 text-secondary";

/**
 * One row of board 08: the whole row is one link to the project page. Below 768 the progress sits under the
 * title (two rows); from 768 the columns are `1fr 260px 24px`, from 1200 `1fr 320px 24px`.
 */
export function ProjectRow({ row, now }: { row: ProjectOverviewRow; now: Date }) {
  const title = row.title || "Untitled project";
  const meta = rowMeta(row, now);
  return (
    <li>
      <Link
        href={`/projects/${encodeURIComponent(row.project_id)}`}
        className={cn(
          "grid grid-cols-[minmax(0,1fr)_24px] items-center gap-x-3 gap-y-2.5 rounded-card p-4 text-primary no-underline",
          "md:grid-cols-[minmax(0,1fr)_260px_24px] md:px-5 md:py-[18px] desk:grid-cols-[minmax(0,1fr)_320px_24px] desk:px-6 desk:py-5",
          "transition-colors duration-fast hover:bg-surface-sunken",
          "focus-visible:[outline-style:solid] focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-focus-ring"
        )}
      >
        <div className="flex min-w-0 flex-col gap-1">
          <h3 className={LABEL_H}>{title}</h3>
          <div className={META}>
            <span className="inline-flex items-center gap-1">{meta.lead}</span>
            {meta.when ? <span className="inline-flex items-center gap-1">{meta.when.text}</span> : null}
          </div>
        </div>
        <div className="col-start-1 flex items-center gap-3 md:col-start-2 md:row-start-1">
          <ProgressBar value={meta.pct} label={`${title} progress`} className="flex-1" />
          <span className="min-w-10 text-right font-heading text-sm font-semibold leading-5 tabular-nums">{meta.pct}%</span>
          <span className="min-w-16 text-right text-sm leading-5 text-secondary">
            {row.done} of {row.total}
          </span>
        </div>
        <ChevronRight
          aria-hidden="true"
          strokeWidth={2}
          className="col-start-2 row-span-2 row-start-1 size-5 text-secondary md:col-start-3 md:row-span-1"
        />
      </Link>
    </li>
  );
}

/** The list card (board 08 `.plist`): raised, 1 px border, radius 14. */
export function ProjectList({ rows, now, label }: { rows: ProjectOverviewRow[]; now: Date; label?: string }) {
  return (
    <ul aria-label={label} className="rounded-card border border-border bg-surface-raised">
      {rows.map((row) => (
        <ProjectRow key={row.project_id} row={row} now={now} />
      ))}
    </ul>
  );
}
