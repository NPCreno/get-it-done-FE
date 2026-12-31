"use client";
import type { TagColor } from "@/app/contracts/enums";
import { useTags } from "@/lib/query/tags";
import { TAGS_SHOWN, TAGS_SHOWN_SMALL, tagColorVar, tagsLabel, tagsOfRow } from "@/lib/tags";
import { cn } from "@/lib/utils";

export function TagDot({ color, className }: { color: TagColor; className?: string }) {
  return <span aria-hidden="true" className={cn("inline-block size-[7px] shrink-0 rounded-full", className)} style={{ backgroundColor: tagColorVar(color) }} />;
}

/** FEAT-26: a task's tags in its meta line: "● errand ● home +3". Nothing without tags. */
export function TaskTags({ task, small = false, className }: { task: { tags?: readonly string[] }; small?: boolean; className?: string }) {
  const { tags: all } = useTags();
  const tags = tagsOfRow(task, all);
  if (!tags.length) return null;
  const more = (shown: number, when?: string) =>
    tags.length > shown ? <span className={cn("shrink-0", when)}>+{tags.length - shown}</span> : null;
  return (
    <span title={tagsLabel(tags)} className={cn("inline-flex min-w-0 flex-wrap items-center gap-x-2 text-xs leading-4 text-secondary", className)}>
      <span className="sr-only">{tagsLabel(tags)}</span>
      <span aria-hidden="true" className="contents">
        {tags.slice(0, small ? TAGS_SHOWN_SMALL : TAGS_SHOWN).map((t, i) => (
          <span key={t.id} className={cn("inline-flex min-w-0 items-center gap-1", i >= TAGS_SHOWN_SMALL && "max-sm:hidden")}>
            <TagDot color={t.color} />
            <span className="max-w-[150px] truncate">{t.name}</span>
          </span>
        ))}
        {small ? (
          more(TAGS_SHOWN_SMALL)
        ) : (
          <>
            {more(TAGS_SHOWN_SMALL, "sm:hidden")}
            {more(TAGS_SHOWN, "max-sm:hidden")}
          </>
        )}
      </span>
    </span>
  );
}
