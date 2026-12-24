"use client";
import Link from "next/link";
import { useMemo } from "react";
import { useBoardTasks } from "@/lib/query/boards";
import { DASH_CARD, DASH_CH, DASH_CS } from "@/app/components/dashboard/dashClasses";
import { CardStatus } from "@/app/components/dashboard/CardStatus";
import { loadStateOf } from "@/lib/query/loadState";
import { isRepeatRow, localDate, missedText, repeatMeta } from "@/lib/repeating";

const PRIORITY_ORDER = { High: 0, Medium: 1, Low: 2 } as const;

/**
 * FEAT-16 Board widget: one project's open tasks (highest priority, then soonest due) and the done count, with a
 * link to its board. A simple list, not the full board card: moving and editing tasks happen on the board.
 */
export default function BoardWidget({ id, projectId, name }: { id: string; projectId: string; name: string }) {
  const [q] = useBoardTasks([projectId]);
  const { open, done } = useMemo(() => {
    const tasks = (q?.data ?? []).filter((t) => !t.deletedAt);
    const openTasks = tasks
      .filter((t) => t.status !== "Complete")
      .sort(
        (a, b) =>
          PRIORITY_ORDER[a.priority] - PRIORITY_ORDER[b.priority] ||
          (a.due_date ?? "9999").localeCompare(b.due_date ?? "9999")
      );
    return { open: openTasks, done: tasks.length - openTasks.length };
  }, [q?.data]);
  const headingId = `bw-board-${id}`;
  const today = localDate();
  return (
    <section aria-labelledby={headingId} className={`${DASH_CARD} flex h-full flex-col gap-2.5 p-4`}>
      <div className="flex items-baseline justify-between gap-2">
        <h2 id={headingId} className={`${DASH_CH} truncate`}>
          {name}
        </h2>
        <span className={DASH_CS}>{q?.data ? `${open.length} open` : ""}</span>
      </div>
      {!q?.data ? (
        <CardStatus
          load={{ state: loadStateOf(q, () => false), onRetry: () => void q.refetch(), retrying: q.isFetching }}
          widget={`${name} board`}
          minHeight={80}
        />
      ) : (
        <ul className="flex min-h-0 flex-1 flex-col gap-1.5 overflow-auto">
          {open.length === 0 && <li className={DASH_CS}>Nothing open. Nice.</li>}
          {open.map((t) => (
            <li key={t.task_id} className="rounded-[var(--dash-r-ctl)] border border-solid border-th-edge px-2.5 py-2 text-sm">
              <span className="block truncate font-semibold text-th-ink-hd">{t.title}</span>
              <span className={DASH_CS}>
                {t.priority}
                {t.status === "Overdue" ? " · Overdue" : ""}
                {/* Dec 24 feedback: a repeating task says which day it is due. */}
                {isRepeatRow(t) ? ` · ${repeatMeta(t, undefined, today).text}` : ""}
                {isRepeatRow(t) && t.repeat.missed.length > 0 ? ` · ${missedText(t.repeat.missed.length)}` : ""}
              </span>
            </li>
          ))}
        </ul>
      )}
      <div className="flex items-center justify-between gap-2">
        <span className={DASH_CS}>{q?.data ? `Completed (${done})` : ""}</span>
        <Link href={`/projects/${encodeURIComponent(projectId)}`} className="inline-flex min-h-11 items-center text-sm font-semibold text-th-ink-hd underline-offset-2 hover:underline">
          Open project
        </Link>
      </div>
    </section>
  );
}
