"use client";
import { useState } from "react";
import { ConfirmDialog, TRASH_NOTE } from "@/app/components/ui/overlay";
import { RECURRING_DELETE_COPY as C, recurringConfirmLabel, type RecurringScope } from "./deleteConfirmState";
import type { TaskDeleteFlow } from "./useTaskDelete";

/**
 * The recurring task's "this one or all" confirm (UX-06: one dialog with two choices and one red button, in
 * place of three stacked buttons). "Only this task" is picked first, so the smaller delete is the default.
 * Mounted only while open, so every opening starts on "Only this task".
 */
export default function RecurringDeleteConfirm({ flow }: { flow: Pick<TaskDeleteFlow, "confirmation"> }) {
  // UX-06c: the choice lives in the inner component, which unmounts on close, so the next opening
  // (for this task or another) starts on "Only this task" again.
  if (!flow.confirmation.open) return null;
  return <OpenRecurringDeleteConfirm c={flow.confirmation} />;
}

function OpenRecurringDeleteConfirm({ c }: { c: TaskDeleteFlow["confirmation"] }) {
  const [scope, setScope] = useState<RecurringScope>("one");
  return (
    <ConfirmDialog
      open
      onOpenChange={(open) => {
        if (!open) c.close();
      }}
      title={c.copy?.title ?? C.title}
      body={c.copy?.body ?? C.body}
      subject={c.taskTitle && !c.copy ? { kind: "Repeating task", name: c.taskTitle } : undefined}
      choices={{
        legend: C.legend,
        value: scope,
        onValueChange: (v) => setScope(v === "all" ? "all" : "one"),
        options: [
          { value: "one", label: C.oneLabel, detail: c.copy?.oneDetail ?? C.oneDetail },
          { value: "all", label: C.allLabel, detail: c.copy?.allDetail ?? C.allDetail },
        ],
      }}
      confirmLabel={recurringConfirmLabel(scope)}
      note={TRASH_NOTE}
      onConfirm={scope === "all" ? c.deleteAll : c.deleteThisOnly}
    />
  );
}
