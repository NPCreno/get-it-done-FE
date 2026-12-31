"use client";
import { Folder, Plus } from "lucide-react";
import type { QuickProject } from "@/lib/quickAdd";
import { TagDot } from "@/app/components/tags/TaskTags";
import type { Tag } from "@/app/contracts/responses";
import { cn } from "@/lib/utils";

export type Suggestion = { kind: "project"; project: QuickProject } | { kind: "create"; name: string } | { kind: "tag"; tag: Tag };

export const optionId = (listId: string, i: number) => `${listId}-${i}`;

/** The title with the typed part in bold. */
function Match({ title, query }: { title: string; query: string }) {
  const q = query.trim().toLowerCase();
  const i = q ? title.toLowerCase().indexOf(q) : -1;
  if (i < 0) return <>{title}</>;
  return (
    <>
      {title.slice(0, i)}
      <b>{title.slice(i, i + q.length)}</b>
      {title.slice(i + q.length)}
    </>
  );
}

/** Under the box on a computer; a row of chips above the box on a phone. The box keeps the focus. */
export default function ProjectSuggestions({
  id,
  items,
  query,
  active,
  onPick,
}: {
  id: string;
  items: Suggestion[];
  query: string;
  active: number;
  onPick: (s: Suggestion) => void;
}) {
  return (
    <ul
      id={id}
      role="listbox"
      aria-label={items[0]?.kind === "tag" ? "Tags" : "Projects"}
      className={cn(
        "max-md:flex max-md:gap-2 max-md:overflow-x-auto max-md:pb-1",
        "md:absolute md:inset-x-0 md:top-full md:z-10 md:mt-1 md:rounded-control md:border md:border-border md:bg-surface-raised md:p-1 md:shadow-raised"
      )}
    >
      {items.map((s, i) => (
        // The box handles the keys (aria-activedescendant).
        // eslint-disable-next-line jsx-a11y/click-events-have-key-events
        <li
          key={s.kind === "project" ? s.project.project_id : s.kind === "tag" ? s.tag.id : "create"}
          id={optionId(id, i)}
          role="option"
          aria-selected={i === active}
          // Keeps the focus (and the phone's keyboard) in the box.
          onPointerDown={(e) => e.preventDefault()}
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => onPick(s)}
          className={cn(
            "flex cursor-pointer select-none items-center gap-2 font-body text-sm leading-5 text-primary",
            "max-md:h-11 max-md:shrink-0 max-md:rounded-full max-md:border max-md:border-border-strong max-md:px-3.5",
            "md:min-h-11 md:rounded-control md:px-3 md:hover:bg-surface-sunken",
            i === active && "bg-surface-sunken"
          )}
        >
          {s.kind === "project" ? (
            <>
              <Folder aria-hidden="true" strokeWidth={2} className="size-4 shrink-0 text-secondary" />
              <span className="min-w-0 truncate max-md:max-w-[180px]">
                <Match title={s.project.title} query={query} />
              </span>
              {s.project.open !== undefined ? (
                <span className="ml-auto shrink-0 text-xs text-secondary max-md:sr-only">
                  {s.project.open} {s.project.open === 1 ? "task" : "tasks"}
                </span>
              ) : null}
            </>
          ) : s.kind === "tag" ? (
            <>
              <TagDot color={s.tag.color} />
              <span className="min-w-0 truncate max-md:max-w-[180px]">
                <Match title={s.tag.name} query={query} />
              </span>
              <span className="ml-auto shrink-0 text-xs text-secondary max-md:sr-only">
                {s.tag.count} {s.tag.count === 1 ? "task" : "tasks"}
              </span>
            </>
          ) : (
            <>
              <Plus aria-hidden="true" strokeWidth={2} className="size-4 shrink-0 text-secondary" />
              <span className="min-w-0 truncate max-md:max-w-[180px]">Create “{s.name}”</span>
              <span className="ml-auto shrink-0 text-xs text-secondary max-md:sr-only">new</span>
            </>
          )}
        </li>
      ))}
    </ul>
  );
}
