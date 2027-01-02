"use client";
import { useDeferredValue, useEffect, useRef, useState, type KeyboardEvent } from "react";
import { Search } from "lucide-react";
import LoadError from "@/app/components/LoadError";
import { Input } from "@/app/components/ui/field";
import type { LinkChoice } from "@/app/contracts/links";
import { LINK_COPY, type LinkSide } from "@/lib/links";
import type { LinkTask } from "@/lib/linksPanel";
import { useCachedTask, useLinkChoices } from "@/lib/query/links";
import { failureOf } from "@/lib/query/unwrap";
import { tasksText } from "@/lib/tags";
import { cn } from "@/lib/utils";
import { shortDate } from "@/lib/whenLabel";

/** Search, pick, done: the picked task comes before or after the one(s) it was opened for. */
export function LinkPicker({ tasks, side: first, onPick }: { tasks: readonly LinkTask[]; side: LinkSide; onPick: (c: LinkChoice, side: LinkSide) => void }) {
  const [side, setSide] = useState(first);
  const [q, setQ] = useState("");
  const [at, setAt] = useState(0);
  const field = useRef<HTMLInputElement>(null);
  const list = useRef<HTMLUListElement>(null);
  const live = useCachedTask(tasks[0].task_id);
  const query = useLinkChoices(
    tasks.map((t) => t.task_id),
    useDeferredValue(q.trim())
  );
  useEffect(() => {
    const t = setTimeout(() => field.current?.focus(), 0);
    return () => clearTimeout(t);
  }, []);
  const links = tasks.length === 1 ? (live ? live.links : tasks[0].links) : null;
  const why = (c: LinkChoice): string | null =>
    links?.[side].some((l) => l.task_id === c.task_id) ? LINK_COPY.have : (side === "after" ? c.loop_before : c.loop_after) ? LINK_COPY.circle : null;
  const rows = query.data ?? [];
  const active = Math.min(at, rows.length - 1);
  const pick = (c: LinkChoice | undefined) => c && !why(c) && onPick(c, side);
  const move = (to: number) => {
    if (!rows.length) return;
    const i = (to + rows.length) % rows.length;
    setAt(i);
    list.current?.children[i]?.scrollIntoView({ block: "nearest" });
  };
  const onKeyDown = (e: KeyboardEvent) => {
    if (e.nativeEvent.isComposing) return;
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      move(active + (e.key === "ArrowDown" ? 1 : -1));
    } else if (e.key === "Enter") {
      e.preventDefault();
      pick(rows[active]);
    }
  };
  return (
    <div className="flex min-h-0 flex-col gap-3 font-body">
      <div role="radiogroup" aria-label={tasks.length === 1 ? `${tasks[0].title} comes` : `${tasksText(tasks.length)} come`} className="flex gap-1 self-start rounded-control bg-surface-sunken p-1">
        {(["after", "before"] as const).map((s) => (
          <button
            key={s}
            type="button"
            role="radio"
            aria-checked={side === s}
            onClick={() => {
              setSide(s);
              field.current?.focus();
            }}
            className={cn(
              "min-h-9 rounded-control px-3 text-sm leading-5 max-md:min-h-11 focus-visible:[outline-style:solid] focus-visible:outline-2 focus-visible:outline-focus-ring",
              side === s ? "bg-surface-raised font-bold text-primary shadow-raised" : "text-secondary"
            )}
          >
            {tasks.length === 1 ? LINK_COPY[s] : s === "after" ? "All come after" : "All come before"}
          </button>
        ))}
      </div>
      <div className="relative">
        <Search aria-hidden="true" strokeWidth={2} className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-secondary" />
        <Input
          ref={field}
          type="text"
          role="combobox"
          aria-expanded="true"
          aria-controls="link-choices"
          aria-activedescendant={rows[active] ? `link-choice-${active}` : undefined}
          aria-label="Search tasks"
          placeholder="Search tasks"
          className="pl-9"
          value={q}
          maxLength={100}
          autoComplete="off"
          onChange={(e) => {
            setQ(e.target.value);
            setAt(0);
          }}
          onKeyDown={onKeyDown}
        />
      </div>
      {query.isError && !query.data ? (
        <LoadError widget="your tasks" failure={failureOf(query.error)} onRetry={() => void query.refetch()} retrying={query.isFetching} variant="compact" />
      ) : (
        <ul ref={list} id="link-choices" role="listbox" aria-label="Tasks" aria-busy={query.isFetching || undefined} className="max-h-[min(360px,45dvh)] min-h-[88px] overflow-y-auto">
          {rows.map((c, i) => {
            const no = why(c);
            const about = no ?? [c.project_title, c.due_date ? shortDate(c.due_date) : null, c.assignee_username].filter(Boolean).join(" · ");
            return (
              // eslint-disable-next-line jsx-a11y/click-events-have-key-events -- the field's keys pick it (aria-activedescendant)
              <li
                key={c.task_id}
                id={`link-choice-${i}`}
                role="option"
                aria-selected={i === active}
                aria-disabled={!!no || undefined}
                onClick={() => pick(c)}
                onPointerMove={() => i !== active && setAt(i)}
                className={cn("flex min-h-11 flex-col justify-center rounded-control px-3 py-1.5", i === active && "bg-accent-subtle", no ? "cursor-default" : "cursor-pointer")}
              >
                <span className={cn("truncate text-[15px] leading-5", no ? "text-secondary" : "text-primary")}>{c.title}</span>
                {about ? <span className="truncate text-[13px] leading-5 text-secondary">{about}</span> : null}
              </li>
            );
          })}
          {query.data && !rows.length ? <li className="px-3 py-2 text-sm leading-5 text-secondary">{q.trim() ? `No open task matches “${q.trim()}”` : "No other open tasks here. Search to find one in another project."}</li> : null}
        </ul>
      )}
    </div>
  );
}
