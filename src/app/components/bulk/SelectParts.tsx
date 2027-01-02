"use client";
import dynamic from "next/dynamic";
import type { MouseEvent, ReactNode } from "react";
import { Check, Lock, Minus, Square } from "lucide-react";
import { Button } from "@/app/components/ui/button";
import { MenuItem, MenuSeparator } from "@/app/components/ui/menu";
import type { ITask } from "@/app/interface/ITask";
import { BULK_COPY, selectAllText, unselectAllText } from "@/lib/bulkSelect";
import { cn } from "@/lib/utils";
import { SelectContext, useSelect, type BulkApi } from "./useBulkSelect";

const loadBar = () => import("./BulkBar");
const Bar = dynamic(loadBar, { ssr: false, loading: () => <div className="h-[52px] rounded-card border-2 [border-color:var(--text-primary)] bg-surface-raised" /> });

/** Around a list whose tasks can be selected: the rows inside find the selection, and it is told to a screen reader. */
export function SelectScope({ api, children }: { api: BulkApi; children: ReactNode }) {
  return (
    <SelectContext.Provider value={api}>
      <div role="status" className="sr-only">
        {api.live}
      </div>
      {children}
    </SelectContext.Provider>
  );
}

/** Where the bar goes while tasks are being selected: in place of the list's header. */
export function SelectBar({ api, className }: { api: BulkApi; className?: string }) {
  return api.on ? (
    <div data-bulk-bar="" className={cn("sticky top-0 z-30", className)}>
      <Bar api={api} />
    </div>
  ) : null;
}

/** "Select", in a list's header. */
export function SelectButton({ api, className }: { api: BulkApi; className?: string }) {
  if (api.on) return null;
  return (
    <Button
      variant="secondary"
      data-select-start=""
      disabled={!api.rows.length}
      data-key="select"
      data-key-text="Select tasks"
      onClick={() => api.start()}
      onPointerEnter={() => void loadBar().catch(() => undefined)}
      className={cn("h-11 shrink-0 gap-1.5 px-3 [&_svg]:size-4 sm:h-9 sm:min-h-9", className)}
    >
      <Square aria-hidden="true" strokeWidth={2} className="max-sm:hidden" />
      <span className="text-[13px] leading-5">{BULK_COPY.select}</span>
    </Button>
  );
}

/** "Select all 8" / "Unselect all 5" of one group. */
export function SelectGroup({ api, rows, name, short = false, className }: { api: BulkApi; rows: readonly ITask[]; name: string; short?: boolean; className?: string }) {
  if (!api.on || !rows.length) return null;
  const all = rows.every((t) => api.has(t.task_id));
  const text = all ? unselectAllText(rows.length) : selectAllText(rows.length);
  return (
    <Button variant="text" aria-label={`${text}: ${name}`} onClick={() => api.setMany(rows, !all)} className={cn("shrink-0 [font-size:13px]", className)}>
      {short ? text.replace(/ \d+$/, "") : text}
    </Button>
  );
}

/** The square itself. */
export function BoxMark({ on, mixed = false }: { on: boolean; mixed?: boolean }) {
  return (
    <span
      aria-hidden="true"
      className={cn("grid size-[18px] shrink-0 place-items-center rounded-[4px] border-2", on || mixed ? "border-accent-fill bg-accent-fill text-on-accent" : "[border-color:var(--text-secondary)] bg-surface-raised")}
    >
      {mixed ? <Minus strokeWidth={3.5} className="size-3" /> : on ? <Check strokeWidth={3.5} className="size-3" /> : null}
    </span>
  );
}

export interface SelectRowParts {
  on: boolean;
  /** Spread on the row's element; `className` goes last in its `cn`. */
  props: { "data-select-row"?: string; "data-picked"?: string; "data-folding"?: string; onClickCapture?: (e: MouseEvent<HTMLElement>) => void };
  className: string;
  /** Left of the Done check. */
  box: ReactNode;
  /** "Not saved", or a lock: near the end of the row. */
  note: ReactNode;
  /** The options menu's first item. */
  menu: ReactNode;
}

/** For the rows of a rounded card: a picked first or last one keeps to its corners. */
export const PICKED_CORNERS = "data-[picked]:first:rounded-t-card data-[picked]:last:rounded-b-card";

const OFF: SelectRowParts = { on: false, props: {}, className: "", box: null, note: null, menu: null };

/** A row of a list whose tasks can be selected. Outside one it adds nothing. */
export function useSelectRow(task: Pick<ITask, "task_id" | "title">): SelectRowParts {
  const api = useSelect();
  const id = task.task_id;
  if (!api?.selectable(id)) return OFF;
  if (!api.on)
    return {
      ...OFF,
      menu: (
        <>
          <MenuItem shortcut="pick" onSelect={() => api.start(id)}>
            {BULK_COPY.select}
          </MenuItem>
          <MenuSeparator />
        </>
      ),
    };
  const picked = api.has(id);
  const note = api.noteOf(id);
  return {
    on: true,
    props: {
      "data-select-row": "",
      "data-picked": picked ? "" : undefined,
      "data-folding": api.folding?.has(id) ? "" : undefined,
      // Anywhere on the row picks it, except on its other buttons. A title that opens the task picks too.
      onClickCapture: (e) => {
        const target = e.target as HTMLElement;
        if (!e.currentTarget.contains(target)) return; // a menu or dialog drawn elsewhere
        const control = target.closest("button, a, input, select, textarea, label");
        if (control && !control.matches("[data-row-open]")) return;
        e.preventDefault();
        e.stopPropagation();
        api.toggle(id, e.shiftKey);
      },
    },
    className: cn("cursor-pointer select-none", picked && "bg-accent-subtle [&_[data-row-title]]:font-bold"),
    box: (
      <button
        type="button"
        role="checkbox"
        aria-checked={picked}
        aria-label={`Select ${task.title}`}
        data-select-box={id}
        onClick={(e) => {
          e.stopPropagation();
          api.toggle(id, e.shiftKey);
        }}
        className="grid size-11 shrink-0 place-items-center rounded-control focus-visible:[outline-style:solid] focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-focus-ring"
      >
        <BoxMark on={picked} />
      </button>
    ),
    note: note ? (
      <span className="inline-flex shrink-0 items-center gap-1 self-center text-[13px] font-semibold leading-5 text-primary">
        {note === "locked" ? <Lock aria-hidden="true" strokeWidth={2} className="size-3.5" /> : null}
        <span className={cn(note === "locked" && "sr-only")}>{note === "failed" ? BULK_COPY.notSaved : BULK_COPY.cantDelete}</span>
      </span>
    ) : null,
    menu: null,
  };
}
