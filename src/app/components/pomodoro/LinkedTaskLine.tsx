"use client";
import type { PomodoroController } from "./usePomodoroController";
import { linkedLine } from "./faceCopy";

/**
 * R3 "Focus on this task" (an addition to boards 17A–C, listed in the report): one muted line "On: <title>"
 * with an "Unlink" text button, under the face's own line. Nothing without a link.
 */
export default function LinkedTaskLine({ ctl, className = "" }: { ctl: Pick<PomodoroController, "linkedTask" | "unlink">; className?: string }) {
  if (!ctl.linkedTask) return null;
  return (
    <p className={`flex max-w-full flex-wrap items-center justify-center gap-x-2 text-[14px] leading-5 ${className}`}>
      <span className="min-w-0 truncate">{linkedLine(ctl.linkedTask.title)}</span>
      <button
        type="button"
        onClick={ctl.unlink}
        className="inline-flex min-h-11 items-center font-bold underline-offset-2 hover:underline focus-visible:[outline-style:solid] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus-ring"
      >
        Unlink
      </button>
    </p>
  );
}
