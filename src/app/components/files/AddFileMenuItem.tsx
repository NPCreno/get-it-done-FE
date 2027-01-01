"use client";
import { useEffect } from "react";
import { MenuItem } from "@/app/components/ui/menu";
import type { ITask } from "@/app/interface/ITask";
import { useSharingEnabled } from "@/lib/sharing";

const load = () => import("./addFile");

/** "Add file" in a task's options: what dropping on the row does, for the keyboard and for touch. */
export function AddFileMenuItem({ task, onOpenTask }: { task: Pick<ITask, "task_id" | "title" | "project_id" | "template_id" | "repeat">; onOpenTask?: () => void }) {
  const on = useSharingEnabled();
  // The browser opens its picker only right after a press, so the code is there before that.
  useEffect(() => {
    if (on) void load().catch(() => undefined);
  }, [on]);
  if (!on) return null;
  const to = { taskId: task.task_id, title: task.title, project_id: task.project_id, template_id: task.template_id ?? task.repeat?.template_id ?? null, openTask: onOpenTask };
  return <MenuItem onSelect={() => void load().then((m) => m.addFile(to))}>Add file</MenuItem>;
}
