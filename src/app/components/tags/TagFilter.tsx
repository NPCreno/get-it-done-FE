"use client";
import { useContext, useMemo, useRef, useState } from "react";
import { Tag as TagIcon } from "lucide-react";
import { Popover, PopoverContent, PopoverTrigger } from "@/app/components/shadcn/popover";
import { SORT_PHONE_QUERY } from "@/app/components/sort/SortControl";
import { TaskToastContext } from "@/app/components/tasks/useTaskDone";
import { Button } from "@/app/components/ui/button";
import { Sheet } from "@/app/components/ui/overlay";
import type { Tag } from "@/app/contracts/responses";
import { useMediaQuery } from "@/hooks/useMediaQuery";
import { useTagFilter, useTags } from "@/lib/query/tags";
import { NO_TAG_FILTER, TAG_COPY, countTags, filterButtonText, filterWords, passesTags, showTasksText, type PickedTags, type TagRow } from "@/lib/tags";
import { cn } from "@/lib/utils";
import { TagChecklist } from "./TagChecklist";

export interface ListTagsApi {
  /** False until I have a tag: then nothing about tags shows. */
  available: boolean;
  tags: Tag[];
  picked: PickedTags;
  on: boolean;
  counts: Map<string, number>;
  /** Rows of the list, and those the filter lets through. */
  total: number;
  shown: number;
  pass: (row: Pick<TagRow, "tags">) => boolean;
  set: (next: PickedTags) => void;
  clear: () => void;
}

/** FEAT-26: one list's tag filter. `rows` is the whole list as it shows without the filter. */
export function useListTags(list: string, rows: readonly Pick<TagRow, "tags">[]): ListTagsApi {
  const { tags } = useTags();
  const toast = useContext(TaskToastContext);
  const [picked, set] = useTagFilter(list, () => toast?.error(TAG_COPY.filterFailed));
  return useMemo(() => {
    const pass = (r: Pick<TagRow, "tags">) => passesTags(r, picked);
    return {
      available: tags.length > 0,
      tags,
      picked,
      on: picked.tags.length > 0,
      counts: countTags(rows),
      total: rows.length,
      shown: rows.filter(pass).length,
      pass,
      set,
      clear: () => set(NO_TAG_FILTER),
    };
  }, [tags, picked, rows, set]);
}

/** "Tags", "Tags: errand +1": beside the View button. */
export function TagFilterButton({ api }: { api: ListTagsApi }) {
  const phone = useMediaQuery(SORT_PHONE_QUERY);
  const button = useRef<HTMLButtonElement>(null);
  const [open, setOpen] = useState(false);
  if (!api.available) return null;
  const trigger = (
    <Button
      ref={button}
      variant="secondary"
      className={cn(
        "h-11 min-w-0 shrink gap-1.5 px-3 [&_svg]:size-4 sm:h-9 sm:min-h-9",
        api.on && "bg-accent-subtle [border-color:var(--text-primary)] [border-width:2px] enabled:hover:bg-accent-subtle"
      )}
      onClick={phone ? () => setOpen(true) : undefined}
    >
      <TagIcon aria-hidden="true" strokeWidth={2} className="max-sm:hidden" />
      <span className="max-w-[180px] truncate text-[13px] leading-5 max-sm:max-w-[120px]">{filterButtonText(api.picked, api.tags)}</span>
    </Button>
  );
  const title = (
    <div className="flex min-h-11 min-w-0 flex-1 items-center justify-between gap-2 pl-2 pr-1">
      <span className="font-heading text-base leading-6 [font-weight:var(--w-heading)]">{TAG_COPY.filterTitle}</span>
      <Button variant="text" className="[font-size:13px]" disabled={!api.on} onClick={api.clear}>
        {TAG_COPY.clear}
      </Button>
    </div>
  );
  const body = <TagChecklist tags={api.tags} counts={api.counts} picked={api.picked} onChange={api.set} />;
  if (phone)
    return (
      <>
        {trigger}
        <Sheet open={open} onOpenChange={setOpen} side="bottom" label={TAG_COPY.filterTitle} closeLabel="Close" header={title} onCloseAutoFocus={(e) => {
            e.preventDefault();
            button.current?.focus();
          }}>
          {body}
          <Button className="mt-2" onClick={() => setOpen(false)}>
            {showTasksText(api.shown)}
          </Button>
        </Sheet>
      </>
    );
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>{trigger}</PopoverTrigger>
      <PopoverContent
        align="end"
        aria-label={TAG_COPY.filterTitle}
        className="max-h-[var(--radix-popover-content-available-height)] w-[300px] overflow-y-auto rounded-card border-border bg-surface-raised p-2 text-primary shadow-overlay"
      >
        {title}
        {body}
      </PopoverContent>
    </Popover>
  );
}

/** "Showing 2 of 9 tasks · tagged #errand and #home · Clear filter", above the list. */
export function TagFilterBar({ api, className }: { api: ListTagsApi; className?: string }) {
  if (!api.on) return null;
  return (
    <div className={cn("flex min-h-11 items-center justify-between gap-3 rounded-control bg-accent-subtle px-3 font-body text-[13px] leading-5 text-primary", className)}>
      <p aria-live="polite" className="min-w-0 break-words py-1.5">
        <span className="max-sm:hidden">
          Showing {api.shown} of {api.total} tasks · tagged{" "}
        </span>
        <span className="sm:hidden">
          {api.shown} of {api.total} ·{" "}
        </span>
        <b>{filterWords(api.picked, api.tags)}</b>
      </p>
      <Button variant="text" className="shrink-0 [font-size:13px] underline" onClick={api.clear}>
        {TAG_COPY.clearFilter}
      </Button>
    </div>
  );
}

/** The list while the filter hides every row. */
export function TagFilterEmpty() {
  return <p className="px-4 py-10 text-center font-body text-sm leading-5 text-secondary">{TAG_COPY.noneHere}</p>;
}
