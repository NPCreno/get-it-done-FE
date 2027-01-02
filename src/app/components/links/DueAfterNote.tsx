"use client";
import { Button } from "@/app/components/ui/button";
import type { LinkSummary } from "@/app/contracts/linkRows";
import { dayAfter, dueTooEarly, titleOfLinked } from "@/lib/links";
import { useCachedTask } from "@/lib/query/links";
import { shortDate } from "@/lib/whenLabel";

/** Under Due: "Before Draft launch post (Wed)", and the button that moves it to the day after. */
export function DueAfterNote({ taskId, links, due, onMove }: { taskId: string; links?: LinkSummary | null; due: string | null; onMove: (to: string) => void }) {
  const now = useCachedTask(taskId);
  const early = dueTooEarly(now ? now.links : links, due);
  if (!early || !due) return null;
  const to = dayAfter(early.due_date!, due);
  return (
    <p className="mt-1 text-sm leading-5 text-secondary">
      {`Before ${titleOfLinked(early)} (${shortDate(early.due_date!)}) `}
      <Button variant="text" onClick={() => onMove(to)}>
        {`Move to ${shortDate(to)}`}
      </Button>
    </p>
  );
}
