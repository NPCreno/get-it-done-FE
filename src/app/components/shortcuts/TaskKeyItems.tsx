"use client";
import { MenuItem } from "@/app/components/ui/menu";
import { askTask, useKeys, type DeskTask } from "@/lib/shortcutStore";

/** "Rename" and "Due date…" in a task's options: the same small panels their keys open. */
export function TaskKeyItems({ task }: { task: DeskTask }) {
  if (!useKeys().desk) return null;
  return (
    <>
      <MenuItem shortcut="rename" onSelect={() => askTask("rename", task)}>
        Rename
      </MenuItem>
      <MenuItem shortcut="due" onSelect={() => askTask("due", task)}>
        Due date…
      </MenuItem>
    </>
  );
}
