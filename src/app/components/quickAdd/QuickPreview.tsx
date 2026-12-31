"use client";
import { useEffect, useState } from "react";
import { CalendarDays, X } from "lucide-react";
import { PART_NAME, QUICK_COPY, duePreview, previewSpoken, type PartKind, type QuickPriority } from "@/lib/quickAdd";
import { TagDot } from "@/app/components/tags/TaskTags";
import { namedTags } from "@/lib/tags";
import { cn } from "@/lib/utils";
import type { SmartText } from "./useSmartText";

/** 28 px to look at, 44 px to hit. */
function Undo({ kind, tag, onUndo }: { kind: PartKind; tag?: string; onUndo: (kind: PartKind, tag?: string) => void }) {
  return (
    <button
      type="button"
      aria-label={`Undo ${PART_NAME[kind].toLowerCase()}${tag ? ` ${tag}` : ""}`}
      onClick={() => onUndo(kind, tag)}
      className={cn(
        "relative inline-flex size-7 shrink-0 items-center justify-center rounded-full text-secondary hover:bg-surface-sunken hover:text-primary",
        "before:absolute before:-inset-2 before:content-['']",
        "focus-visible:[outline-style:solid] focus-visible:outline-2 focus-visible:outline-focus-ring"
      )}
    >
      <X aria-hidden="true" strokeWidth={2} className="size-3.5" />
    </button>
  );
}

const BARS: Record<QuickPriority, number> = { Low: 1, Medium: 2, High: 3 };
const BAR_H = ["h-1", "h-[7px]", "h-2.5"];

function PriorityPill({ priority }: { priority: QuickPriority }) {
  return (
    <span className="inline-flex items-center gap-1.5 rounded-full border border-border px-2 py-0.5 text-xs leading-4 text-primary">
      <span aria-hidden="true" className="flex items-end gap-0.5">
        {BAR_H.map((h, i) => (
          <i key={h} className={cn("block w-[3px] rounded-[1px]", h, i < BARS[priority] ? "bg-current" : "bg-border-strong")} />
        ))}
      </span>
      {priority}
    </span>
  );
}

/** What was understood, each part with its ×: the end of the pop-up's preview row, and the board columns' line. */
export function QuickParts({ smart, showNoDate = false }: { smart: SmartText; showNoDate?: boolean }) {
  const { parsed, now, undo } = smart;
  return (
    <>
      {parsed.priority ? (
        <span className="inline-flex items-center gap-0.5">
          <PriorityPill priority={parsed.priority} />
          <Undo kind="priority" onUndo={undo} />
        </span>
      ) : null}
      {namedTags(parsed.tags.map((t) => t.name), smart.tags).map((t) => (
        <span key={t.name} className="inline-flex min-w-0 items-center gap-0.5 text-xs leading-4 text-secondary">
          <TagDot color={t.color} className="mr-1" />
          <span className="max-w-[150px] truncate">{t.name}</span>
          {t.isNew ? <span className="ml-1 rounded-[4px] border border-border px-1 text-[11px]">new</span> : null}
          <Undo kind="tag" tag={t.name} onUndo={undo} />
        </span>
      ))}
      {parsed.due ? (
        <span className="inline-flex items-center gap-0.5 text-xs font-bold leading-4 text-primary">
          <CalendarDays aria-hidden="true" strokeWidth={2} className="mr-1 size-[13px] shrink-0" />
          {duePreview(parsed.due, now)}
          <Undo kind="date" onUndo={undo} />
        </span>
      ) : showNoDate ? (
        <span className="text-xs leading-4 text-secondary">{QUICK_COPY.noDate}</span>
      ) : null}
    </>
  );
}

/** "“Friday” kept as text · Read it as a date", and "5 PM already passed today, so it's tomorrow." */
export function QuickNotes({ smart }: { smart: SmartText }) {
  const { keptLine, parsed, reread } = smart;
  return (
    <>
      {keptLine ? (
        <p className="text-xs leading-5 text-primary">
          “{keptLine.words}” kept as text ·{" "}
          <button
            type="button"
            onClick={reread}
            className="relative underline underline-offset-2 before:absolute before:-inset-x-1 before:-inset-y-3 before:content-[''] focus-visible:[outline-style:solid] focus-visible:outline-2 focus-visible:outline-focus-ring"
          >
            Read it as a {PART_NAME[keptLine.kind].toLowerCase()}
          </button>
        </p>
      ) : null}
      {parsed.note ? <p className="text-xs leading-5 text-primary">{parsed.note}</p> : null}
    </>
  );
}

/** The dashed row: the task as it will be saved. */
export function QuickPreview({ smart, projectLabel }: { smart: SmartText; projectLabel: string }) {
  const { parsed } = smart;
  return (
    <div
      role="group"
      aria-label="Preview"
      className="flex flex-wrap items-center gap-x-2.5 gap-y-1 rounded-control border border-dashed border-border-strong bg-surface-raised py-1.5 pl-3 pr-2"
    >
      <span className="text-[11px] font-bold uppercase leading-4 tracking-[.05em] text-secondary">Preview</span>
      <span className="flex min-w-0 max-w-full items-center gap-2.5">
        <span aria-hidden="true" className="size-4 shrink-0 rounded-full border-2 border-[color:var(--text-secondary)]" />
        <span className={cn("min-w-0 truncate text-sm leading-5", parsed.title ? "font-medium text-primary" : "text-secondary")}>
          {parsed.title || "No title yet"}
        </span>
      </span>
      <span className="ml-auto flex min-h-7 min-w-0 flex-wrap items-center gap-x-2 gap-y-1">
        <QuickParts smart={smart} showNoDate />
        {parsed.project ? (
          <span className="inline-flex min-w-0 items-center gap-0.5">
            <span className="max-w-[180px] truncate text-xs leading-4 text-secondary">#{parsed.project.title}</span>
            <Undo kind="project" onUndo={smart.undo} />
          </span>
        ) : (
          <span className="max-w-[180px] truncate text-xs leading-4 text-secondary">#{projectLabel}</span>
        )}
      </span>
    </div>
  );
}

/** Read out 400 ms after typing stops; an undo or a save is said at once. */
export function QuickLive({ smart, projectTitle, saved }: { smart: SmartText; projectTitle: string | null; saved: string }) {
  const words = previewSpoken(smart.parsed, projectTitle, smart.now);
  const [quiet, setQuiet] = useState("");
  useEffect(() => {
    const t = setTimeout(() => setQuiet(words), 400);
    return () => clearTimeout(t);
  }, [words]);
  return (
    <p aria-live="polite" className="sr-only">
      {smart.said || (smart.text ? quiet : saved)}
    </p>
  );
}
