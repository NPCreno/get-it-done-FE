"use client";
import { MenuItem } from "@/app/components/ui/menu";
import type { ITask } from "@/app/interface/ITask";
import { openComments } from "@/lib/commentsPanel";
import { useSharingEnabled } from "@/lib/sharing";

/** "Comments" in a task's options: the way in when a task has none yet. */
export function CommentsMenuItem({ task, onOpenTask }: { task: Pick<ITask, "task_id" | "title">; onOpenTask?: () => void }) {
  if (!useSharingEnabled()) return null;
  return (
    <MenuItem shortcut="comment" onSelect={() => openComments({ taskId: task.task_id, title: task.title, openTask: onOpenTask })}>
      Comments
    </MenuItem>
  );
}
