"use client";
import { Link2 } from "lucide-react";
import type { ITask } from "@/app/interface/ITask";
import { linkTag, titleOfLinked, waitsFor } from "@/lib/links";
import { openLinkList } from "@/lib/linksPanel";
import { cn } from "@/lib/utils";

/** FEAT-32, on a board card: "Waits for 2", then "Ready" for a day. On a phone, which has no lines, also what for. */
export function LinkTag({ task, now }: { task: Pick<ITask, "task_id" | "title" | "status" | "project_id" | "links">; now: Date }) {
  const tag = linkTag(task, now);
  if (!tag) return null;
  const waits = waitsFor(task.links);
  return (
    <button
      type="button"
      data-link-tag=""
      aria-label={`${tag.text}. Links of ${task.title}`}
      onClick={(e) => {
        e.stopPropagation();
        openLinkList(task);
      }}
      className={cn(
        "relative inline-flex min-h-6 min-w-0 max-w-full items-center gap-1 rounded-full border px-2 text-xs font-bold leading-4 before:absolute before:-inset-2 before:content-[''] hover:underline",
        "focus-visible:[outline-style:solid] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus-ring",
        tag.ready ? "border-transparent bg-accent-subtle text-accent-text" : "border-border-strong text-primary"
      )}
    >
      <Link2 aria-hidden="true" strokeWidth={2} className="size-3.5 shrink-0" />
      <span className="shrink-0">{tag.text}</span>
      {waits.length ? (
        <span className="min-w-0 truncate font-normal text-secondary min-[900px]:hidden">{`after ${titleOfLinked(waits[0])}${waits.length > 1 ? ` +${waits.length - 1}` : ""}`}</span>
      ) : null}
    </button>
  );
}
