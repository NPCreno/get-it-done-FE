"use client";
import { useId, useState, type ReactNode } from "react";
import { Check, ListFilter } from "lucide-react";
import { Popover, PopoverContent, PopoverTrigger } from "@/app/components/shadcn/popover";
import { Button } from "@/app/components/ui/button";
import { Sheet } from "@/app/components/ui/overlay";
import { useMediaQuery } from "@/hooks/useMediaQuery";
import { DIRS, FIELDS, SORT_COPY, sortSummary, viewLabel } from "@/lib/taskSort";
import { cn } from "@/lib/utils";
import { GripDots } from "./SortDnd";
import type { ListSortApi } from "./useListSort";

/** The View menu is a bottom sheet below this width. */
export const SORT_PHONE_QUERY = "(max-width: 639px)";

/** "Sorted by Due date · soonest first" and the View button with the list's sort (FEAT-23). */
export function SortControl({
  api,
  onReorder,
  tags,
  className,
}: {
  api: ListSortApi;
  onReorder: () => void;
  /** FEAT-26: the Tags button, left of View. */
  tags?: ReactNode;
  className?: string;
}) {
  const phone = useMediaQuery(SORT_PHONE_QUERY);
  const [open, setOpen] = useState(false);
  const trigger = (
    <Button
      variant="secondary"
      aria-label={viewLabel(api.sort)}
      className="size-11 shrink-0 gap-1.5 p-0 [&_svg]:size-4 sm:h-9 sm:min-h-9 sm:w-auto sm:px-3"
      onClick={phone ? () => setOpen(true) : undefined}
    >
      <ListFilter aria-hidden="true" strokeWidth={2} />
      <span className="hidden text-[13px] leading-5 sm:inline">{SORT_COPY.view}</span>
    </Button>
  );
  const menu = (
    <SortMenu
      api={api}
      onReorder={() => {
        setOpen(false);
        onReorder();
      }}
    />
  );
  return (
    <div className={cn("flex min-w-0 flex-wrap items-center justify-between gap-2", className)}>
      <p className="min-w-0 flex-[1_1_120px] text-[13px] leading-5 text-secondary">
        {SORT_COPY.sortedBy} <span className="font-semibold text-primary">{sortSummary(api.sort)}</span>
      </p>
      <div aria-live="polite" className="sr-only">
        {api.live}
      </div>
      <div className="flex min-w-0 shrink-0 items-center gap-2">
      {tags}
      {phone ? (
        <>
          {trigger}
          <Sheet
            open={open}
            onOpenChange={setOpen}
            side="bottom"
            label={SORT_COPY.view}
            closeText={SORT_COPY.done}
            header={<span className="font-heading text-lg leading-6 [font-weight:var(--w-heading)]">{SORT_COPY.view}</span>}
          >
            {menu}
          </Sheet>
        </>
      ) : (
        <Popover open={open} onOpenChange={setOpen}>
          <PopoverTrigger asChild>{trigger}</PopoverTrigger>
          <PopoverContent
            align="end"
            aria-label={viewLabel(api.sort)}
            className="max-h-[var(--radix-popover-content-available-height)] w-[280px] overflow-y-auto rounded-card border-border bg-surface-raised p-2 text-primary shadow-overlay"
          >
            {menu}
          </PopoverContent>
        </Popover>
      )}
      </div>
    </div>
  );
}

const LEGEND = "px-2 pb-1 pt-1.5 text-[13px] font-semibold leading-5 text-secondary";
const RING =
  "has-[:focus-visible]:[outline-style:solid] has-[:focus-visible]:outline-2 has-[:focus-visible]:-outline-offset-2 has-[:focus-visible]:outline-focus-ring";

function SortMenu({ api, onReorder }: { api: ListSortApi; onReorder: () => void }) {
  const id = useId();
  const { sort } = api;
  const dirs = DIRS[sort.field];
  return (
    <div className="flex flex-col gap-1 font-body">
      <fieldset className="m-0 min-w-0 border-0 p-0">
        <legend className={LEGEND}>{SORT_COPY.sortBy}</legend>
        {FIELDS.map((f) => {
          const on = f.field === sort.field;
          return (
            <label
              key={f.field}
              className={cn(
                "flex min-h-11 cursor-pointer items-center gap-2 rounded-control px-2 text-[15px] leading-5",
                RING,
                on ? "bg-accent-subtle font-semibold" : "hover:bg-surface-sunken"
              )}
            >
              <input type="radio" name={`${id}-field`} checked={on} onChange={() => api.setSort(f.field)} className="sr-only" />
              <Check aria-hidden="true" strokeWidth={2.5} className={cn("size-4 shrink-0 text-accent-text", !on && "invisible")} />
              <span>{f.label}</span>
              {f.hint ? <span className="ml-auto text-[13px] font-normal text-secondary">{f.hint}</span> : null}
            </label>
          );
        })}
      </fieldset>
      {dirs.length > 0 ? (
        <fieldset className="m-0 min-w-0 border-0 p-0">
          <legend className={LEGEND}>{SORT_COPY.order}</legend>
          <div className="flex gap-0.5 rounded-field border border-border p-[3px]">
            {dirs.map((d) => {
              const on = d.dir === sort.dir;
              return (
                <label
                  key={d.dir}
                  className={cn(
                    "flex min-h-11 flex-1 cursor-pointer items-center justify-center whitespace-nowrap rounded-[8px] px-2 text-[13px] font-semibold leading-5 sm:min-h-9",
                    RING,
                    on ? "bg-accent-subtle text-primary" : "text-secondary hover:bg-surface-sunken"
                  )}
                >
                  <input type="radio" name={`${id}-dir`} checked={on} onChange={() => api.setSort(sort.field, d.dir)} className="sr-only" />
                  {d.label}
                </label>
              );
            })}
          </div>
        </fieldset>
      ) : (
        <p className="px-2 py-1.5 text-[13px] leading-5 text-secondary">{SORT_COPY.manualNote}</p>
      )}
      <div className="mx-1 my-1 h-px bg-border" />
      <button
        type="button"
        disabled={!api.ready || api.rows.length < 2}
        onClick={onReorder}
        className="flex min-h-11 w-full items-center gap-2.5 rounded-control px-2 text-left text-[15px] font-semibold leading-5 hover:bg-surface-sunken focus-visible:[outline-style:solid] focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-focus-ring disabled:pointer-events-none disabled:opacity-45"
      >
        <span className="grid size-4 place-items-center text-secondary">
          <GripDots />
        </span>
        {SORT_COPY.reorder}
      </button>
      <p className="px-2 pb-1 text-[13px] leading-5 text-secondary">{SORT_COPY.savedHere}</p>
    </div>
  );
}
