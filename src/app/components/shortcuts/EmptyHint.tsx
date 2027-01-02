"use client";
import { keyText, useKeys } from "@/lib/shortcutStore";
import { cn } from "@/lib/utils";

const KBD = "rounded-[6px] border border-border px-1.5 font-body text-xs leading-5";

/** FEAT-34, in an empty list: "Press N to add a task, or ? for all shortcuts." Gone once three keys were used. */
export function EmptyHint({ className }: { className?: string }) {
  const k = useKeys();
  const add = keyText("new", k);
  const help = keyText("help", k);
  if (!k.desk || k.knows || !add) return null;
  return (
    <p className={cn("text-sm leading-5 text-secondary", className)}>
      Press <kbd className={KBD}>{add}</kbd> to add a task
      {help ? (
        <>
          , or <kbd className={KBD}>{help}</kbd> for all shortcuts
        </>
      ) : null}
      .
    </p>
  );
}
