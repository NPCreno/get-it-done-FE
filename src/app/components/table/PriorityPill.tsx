import type { TaskPriority } from "@/app/contracts/enums";
import { cn } from "@/lib/utils";

const BARS: Record<TaskPriority, number> = { Low: 1, Medium: 2, High: 3 };

/** FEAT-27: three rising bars and the word, so a priority never rests on colour. */
export function PriorityPill({ priority, className }: { priority: TaskPriority; className?: string }) {
  return (
    <span className={cn("inline-flex h-[22px] shrink-0 items-center gap-1.5 rounded-full border border-border px-2 text-xs leading-4 text-primary", className)}>
      <span aria-hidden="true" className="flex items-end gap-[2px]">
        {[4, 7, 10].map((h, i) => (
          <span key={h} style={{ height: h }} className={cn("w-[3px] rounded-[1px]", i < BARS[priority] ? "bg-current" : "bg-border-strong opacity-40")} />
        ))}
      </span>
      {priority}
    </span>
  );
}
