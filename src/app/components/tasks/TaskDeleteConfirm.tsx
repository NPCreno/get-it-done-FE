"use client";
import { ConfirmDialog, TRASH_NOTE } from "@/app/components/ui/overlay";
import type { TaskDeleteFlow } from "./useTaskDelete";

/**
 * BUG-05 "Delete this task?" for `useTaskDelete().requestDelete`. UX-06: the kit's destructive confirm, with
 * the task's title in its own card. "Keep it" is focused first; Esc or a click outside cancels; focus returns
 * to the opener (Radix).
 */
export default function TaskDeleteConfirm({ flow }: { flow: Pick<TaskDeleteFlow, "deleteConfirmation"> }) {
  const c = flow.deleteConfirmation;
  return (
    <ConfirmDialog
      open={c.open}
      onOpenChange={(open) => {
        if (!open) c.cancel();
      }}
      title={c.title}
      body={c.description}
      subject={{ kind: "Task", name: c.taskTitle }}
      confirmLabel="Delete task"
      note={TRASH_NOTE}
      onConfirm={c.confirm}
    />
  );
}
