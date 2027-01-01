"use client";
import { MessageSquare } from "lucide-react";
import type { ITask } from "@/app/interface/ITask";
import { commentCount, commentLine } from "@/lib/commentLine";
import { openComments } from "@/lib/commentsPanel";
import { useSessionUserId } from "@/lib/query/queries";
import { cn } from "@/lib/utils";

type Row = Pick<ITask, "task_id" | "title" | "comments">;
interface Props {
  task: Row;
  /** "Open task" in the panel. */
  onOpenTask?: () => void;
  className?: string;
}

const RING = "focus-visible:[outline-style:solid] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus-ring";

function Bubble({ unread }: { unread: boolean }) {
  return <MessageSquare aria-hidden="true" strokeWidth={2} className={cn("size-3 shrink-0", unread && "fill-current")} />;
}

/** FEAT-29, under a task: "Sam: Notes are in the release doc.", or "New · Ana: …" in bold. Nothing without comments. */
export function CommentLine({ task, onOpenTask, className }: Props) {
  const me = useSessionUserId() ?? "";
  if (!task.comments?.count) return null;
  const l = commentLine(task.comments, me, task.title);
  return (
    <button
      type="button"
      data-comment-line=""
      aria-label={l.label}
      onClick={(e) => {
        e.stopPropagation();
        openComments({ taskId: task.task_id, title: task.title, openTask: onOpenTask });
      }}
      className={cn(
        "flex min-h-11 w-full min-w-0 max-w-full items-center gap-1.5 rounded-control text-left text-[13px] leading-5 hover:text-primary hover:underline md:min-h-6",
        l.unread ? "font-bold text-primary" : "text-secondary",
        RING,
        className
      )}
    >
      <Bubble unread={l.unread} />
      <span className="min-w-0 truncate">
        {l.unread ? "New · " : null}
        {`${l.name}: ${l.text}`}
      </span>
      {l.more ? <span className="shrink-0">{`· +${l.more} more`}</span> : null}
    </button>
  );
}

/** On a board card: "4 · 2 new". */
export function CommentCount({ task, onOpenTask, className }: Props) {
  if (!task.comments?.count) return null;
  const text = commentCount(task.comments);
  return (
    <button
      type="button"
      data-comment-line=""
      aria-label={`Comments on ${task.title}: ${text}`}
      onClick={(e) => {
        e.stopPropagation();
        openComments({ taskId: task.task_id, title: task.title, openTask: onOpenTask });
      }}
      className={cn(
        "relative inline-flex min-h-6 items-center gap-1 rounded-control text-xs leading-4 tabular-nums before:absolute before:-inset-2.5 before:content-[''] hover:text-primary hover:underline",
        task.comments.unread ? "font-bold text-primary" : "text-secondary",
        RING,
        className
      )}
    >
      <Bubble unread={task.comments.unread > 0} />
      {text}
    </button>
  );
}
