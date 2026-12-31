"use client";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { StarIcon } from "@/app/components/stars/StarButton";
import { Button } from "@/app/components/ui/button";
import { SORT_COPY, moveInGroup, movedText, reorderTitle, type SortGroup, type SortRow } from "@/lib/taskSort";
import { cn } from "@/lib/utils";
import { GripDots } from "./SortDnd";
import type { ListSortApi } from "./useListSort";

type Row = SortRow & { starred?: boolean };

/** The list's rows now, in the order being made (a task finished or added meanwhile leaves or comes in on top). */
function ordered(groups: readonly SortGroup<Row>[], ids: readonly string[]): SortGroup<Row>[] {
  const at = new Map(ids.map((id, i) => [id, i]));
  return groups.map((g) => ({ ...g, rows: [...g.rows].sort((a, b) => (at.get(a.task_id) ?? -1) - (at.get(b.task_id) ?? -1)) }));
}

/** FEAT-23 "Reorder tasks…": the list with Up and Down buttons, for anyone who would rather not drag. */
export function ReorderPanel({ api, onClose }: { api: ListSortApi<Row>; onClose: () => void }) {
  const [ids, setIds] = useState(() => api.rows.map((r) => r.task_id));
  const [live, setLive] = useState("");
  const root = useRef<HTMLDivElement>(null);
  const refocus = useRef<{ id: string; dir: "up" | "down" } | null>(null);
  const groups = ordered(api.groups, ids).filter((g) => g.rows.length > 0);

  useEffect(() => root.current?.querySelector<HTMLElement>("h3")?.focus(), []);
  // The pressed button moved with its row, which drops its focus. At an end of the group the other button takes it.
  useLayoutEffect(() => {
    const f = refocus.current;
    if (!f) return;
    refocus.current = null;
    const find = (dir: string) => root.current?.querySelector<HTMLButtonElement>(`[data-move="${dir}:${CSS.escape(f.id)}"]:not(:disabled)`);
    (find(f.dir) ?? find(f.dir === "up" ? "down" : "up"))?.focus();
  }, [ids]);

  const move = (id: string, index: number, dir: "up" | "down") => {
    const moved = moveInGroup(groups, id, index + (dir === "up" ? -1 : 1));
    if (!moved) return;
    refocus.current = { id, dir };
    setIds(moved.ids);
    setLive((t) => (t === movedText(moved.position) ? `${t}\u00a0` : movedText(moved.position)));
  };

  return (
    // eslint-disable-next-line jsx-a11y/no-static-element-interactions -- Esc is a shortcut for the Cancel button
    <div
      ref={root}
      className="flex flex-col gap-2.5"
      onKeyDown={(e) => {
        if (e.key === "Escape" && !e.defaultPrevented) onClose();
      }}
    >
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-field bg-accent-subtle py-1.5 pl-3.5 pr-1.5">
        <h3 tabIndex={-1} className="min-w-0 break-words text-[15px] font-bold leading-5 text-primary outline-none">
          {reorderTitle(api.name)}
        </h3>
        <div className="flex gap-1.5">
          <Button variant="secondary" onClick={onClose}>
            {SORT_COPY.cancel}
          </Button>
          <Button
            onClick={() => {
              const next = groups.flatMap((g) => g.rows.map((r) => r.task_id));
              const same = next.join("|") === api.rows.map((r) => r.task_id).join("|");
              if (!same || api.sort.field !== "manual") api.saveOrder(next);
              onClose();
            }}
          >
            {SORT_COPY.done}
          </Button>
        </div>
      </div>
      <div aria-live="polite" className="sr-only">
        {live}
      </div>
      {groups.map((g) => (
        <section key={g.key} aria-label={g.label} className="flex flex-col gap-1.5">
          {groups.length > 1 || g.key !== "rest" ? <p className="px-1 text-[13px] font-semibold leading-5 text-secondary">{g.label}</p> : null}
          <ul className="overflow-hidden rounded-card border border-border bg-surface-raised">
            {g.rows.map((r, i) => (
              <li key={r.task_id} className="flex items-center gap-2 border-t border-border px-2 py-1 first:border-t-0">
                <span aria-hidden="true" className="grid w-5 shrink-0 place-items-center text-secondary">
                  <GripDots />
                </span>
                {r.starred ? <StarIcon on size="tab" /> : null}
                <span className="min-w-0 flex-1 break-words text-[15px] leading-5 text-primary">{r.title}</span>
                {(["up", "down"] as const).map((dir) => (
                  <Button
                    key={dir}
                    variant="secondary"
                    data-move={`${dir}:${r.task_id}`}
                    aria-label={`${dir === "up" ? SORT_COPY.moveUp : SORT_COPY.moveDown} ${r.title}`}
                    disabled={dir === "up" ? i === 0 : i === g.rows.length - 1}
                    className={cn("min-w-14 shrink-0 px-2 text-[13px] sm:min-w-16")}
                    onClick={() => move(r.task_id, i, dir)}
                  >
                    {dir === "up" ? "Up" : "Down"}
                  </Button>
                ))}
              </li>
            ))}
          </ul>
        </section>
      ))}
      <p className="px-1 text-[13px] leading-5 text-secondary">{SORT_COPY.reorderNote}</p>
    </div>
  );
}
