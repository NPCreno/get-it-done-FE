"use client";
import { Link2 } from "lucide-react";
import { CommentLine } from "@/app/components/comments/CommentLine";
import type { ITask } from "@/app/interface/ITask";
import { useNow } from "@/hooks/useNow";
import { linkLine } from "@/lib/links";
import { openLinkList } from "@/lib/linksPanel";
import { cn } from "@/lib/utils";

const RING = "focus-visible:[outline-style:solid] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus-ring";

/** FEAT-32, under a task: "Up after: Draft launch post and 1 more", "Ready to start · … is done", "Next up: …". */
export default function LinkLine({ task, onOpenTask, className }: { task: ITask; onOpenTask?: () => void; className?: string }) {
  const line = linkLine(task, useNow());
  if (!line || (line.kind === "next" && task.comments?.count)) return <CommentLine task={task} onOpenTask={onOpenTask} className={className} />;
  const { kind, lead, title, tail } = line;
  return (
    <button
      type="button"
      data-link-line={kind}
      aria-label={`${lead}${title}${tail}. Links of ${task.title}`}
      onClick={(e) => {
        e.stopPropagation();
        openLinkList(task);
      }}
      className={cn(
        "flex min-h-11 w-full min-w-0 max-w-full items-center gap-1.5 rounded-control text-left text-[13px] leading-5 text-secondary hover:text-primary hover:underline md:min-h-6",
        RING,
        className
      )}
    >
      <Link2 aria-hidden="true" strokeWidth={2} className="size-3.5 shrink-0" />
      <span className="min-w-0 truncate">
        {kind === "ready" ? <b className="font-bold text-primary">Ready to start</b> : lead}
        {kind === "ready" ? " · " : null}
        <span className={cn(kind !== "ready" && "font-bold text-primary", kind === "trash" && "line-through")}>{title}</span>
        {tail}
      </span>
    </button>
  );
}
