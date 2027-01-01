"use client";
import { MenuItem } from "@/app/components/ui/menu";
import type { ITask } from "@/app/interface/ITask";
import { openComments } from "@/lib/commentsPanel";
import { useSharingEnabled } from "@/lib/sharing";

/** "Comments" in a task's options: the way in when a task has none yet. */
export function CommentsMenuItem({ task, onOpenTask, hint }: { task: Pick<ITask, "task_id" | "title">; onOpenTask?: () => void; hint?: string }) {
  if (!useSharingEnabled()) return null;
  return (
    <MenuItem onSelect={() => openComments({ taskId: task.task_id, title: task.title, openTask: onOpenTask })}>
      <span className="flex-1">Comments</span>
      {hint ? <kbd className="text-xs text-secondary">{hint}</kbd> : null}
    </MenuItem>
  );
}
