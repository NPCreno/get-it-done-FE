"use client";
import { useRef, type KeyboardEvent } from "react";
import { useRouter } from "next/navigation";
import { Check, Plus, X } from "lucide-react";
import { openTaskOf } from "@/app/components/files/openTask";
import { Button } from "@/app/components/ui/button";
import type { LinkedTask } from "@/app/contracts/linkRows";
import { useMediaQuery } from "@/hooks/useMediaQuery";
import { LINK_COPY, titleOfLinked, type LinkSide } from "@/lib/links";
import { openLinkPicker, runLinksJob, type LinkTask } from "@/lib/linksPanel";
import { useCachedTask } from "@/lib/query/links";
import { cn } from "@/lib/utils";

const RING = "focus-visible:[outline-style:solid] focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-focus-ring";

/** What a task comes after and before, to add to and take from. ↑↓ move, Enter opens, Delete removes. */
export default function OrderBox({ task: given, canLeave = true, onLeave, className }: { task: LinkTask; /** Opening another task leaves this one. */ canLeave?: boolean; onLeave?: () => void; className?: string }) {
  const now = useCachedTask(given.task_id);
  const task = now ? { ...given, links: now.links } : given;
  const router = useRouter();
  const wide = useMediaQuery("(min-width: 900px)");
  const root = useRef<HTMLDivElement>(null);
  const remove = (l: LinkedTask) => runLinksJob({ kind: "remove", ids: [l.id], said: `Link to ${titleOfLinked(l)} removed` });
  const openable = (l: LinkedTask) => canLeave && !!l.task_id && !l.trashed;
  const go = (l: LinkedTask) => {
    if (!openable(l)) return;
    onLeave?.();
    openTaskOf({ taskId: l.task_id!, title: titleOfLinked(l), project_id: l.project_id }, router);
  };
  const onKeyDown = (e: KeyboardEvent) => {
    const all = [...(root.current?.querySelectorAll<HTMLElement>("[data-chip]") ?? [])];
    const i = all.findIndex((c) => c.contains(e.target as Node));
    if (i < 0) return;
    const to = { ArrowDown: i + 1, ArrowUp: i - 1 }[e.key];
    if (to !== undefined) {
      e.preventDefault();
      all[(to + all.length) % all.length].querySelector<HTMLElement>("button")?.focus();
    } else if (e.key === "Delete" || e.key === "Backspace") {
      e.preventDefault();
      e.stopPropagation();
      all[i].querySelector<HTMLElement>("[data-remove]")?.click();
      (all[i + 1] ?? all[i - 1] ?? root.current)?.querySelector<HTMLElement>("button")?.focus();
    }
  };
  const side = (name: LinkSide) => (
    <div className="flex flex-col gap-1 sm:flex-row sm:items-start sm:gap-3">
      <span className="shrink-0 pt-1 text-sm leading-5 text-secondary sm:w-[104px]">{LINK_COPY[name]}</span>
      <ul aria-label={LINK_COPY[name]} className="flex min-w-0 flex-1 flex-wrap items-center gap-1.5">
        {(task.links?.[name] ?? []).map((l) => (
          <li key={l.id} data-chip="" className="inline-flex min-w-0 max-w-full items-center rounded-full border border-border-strong bg-surface-raised pl-3 text-sm leading-5">
            <button
              type="button"
              aria-disabled={!openable(l) || undefined}
              aria-label={`${titleOfLinked(l)}${l.trashed ? ", in Trash" : l.done ? ", done" : ""}`}
              onClick={() => go(l)}
              className={cn("flex min-h-8 min-w-0 items-center gap-1.5 rounded-full text-left max-md:min-h-11", RING, openable(l) ? "hover:underline" : "cursor-default")}
            >
              {l.done ? <Check aria-hidden="true" strokeWidth={2.5} className="size-3.5 shrink-0 text-secondary" /> : null}
              <span className={cn("min-w-0 truncate", l.task_id ? "font-bold text-primary" : "italic text-secondary", (l.done || l.trashed) && "font-normal text-secondary line-through")}>{titleOfLinked(l)}</span>
              {l.trashed ? <span className="shrink-0 text-secondary">· in Trash</span> : l.task_id && l.project_id !== (task.project_id ?? null) && l.project_title ? <span className="min-w-0 truncate text-secondary">· {l.project_title}</span> : !l.task_id && !l.done ? <span className="shrink-0 text-secondary">(not done)</span> : null}
            </button>
            <button
              type="button"
              data-remove=""
              aria-label={`Remove link to ${titleOfLinked(l)}`}
              onClick={() => remove(l)}
              className={cn("grid size-8 shrink-0 place-items-center rounded-full text-secondary hover:bg-surface-sunken hover:text-primary max-md:size-11", RING)}
            >
              <X aria-hidden="true" strokeWidth={2} className="size-4" />
            </button>
          </li>
        ))}
        <li>
          <Button variant="ghost" size="sm" aria-label={`Add: ${LINK_COPY[name].toLowerCase()}`} onClick={() => openLinkPicker([task], name)} className="px-2 [&_svg]:size-4">
            <Plus aria-hidden="true" strokeWidth={2} />
            Add
          </Button>
        </li>
      </ul>
    </div>
  );
  return (
    // eslint-disable-next-line jsx-a11y/no-noninteractive-element-interactions -- the arrows move between its buttons, which are the focus stops
    <div ref={root} role="group" aria-label="Order" onKeyDown={onKeyDown} className={cn("flex flex-col gap-2 font-body", className)}>
      {side("after")}
      {side("before")}
      {wide && canLeave && task.links && task.project_id ? (
        <Button
          variant="text"
          className="self-start text-sm"
          onClick={() => {
            onLeave?.();
            router.push(`/projects?view=boards&focus=${encodeURIComponent(task.task_id)}`);
          }}
        >
          See on the board →
        </Button>
      ) : null}
    </div>
  );
}
