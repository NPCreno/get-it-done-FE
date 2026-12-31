"use client";
import { useCallback, useEffect, useId, useRef, useState } from "react";
import { Search } from "lucide-react";
import { Button } from "@/app/components/ui/button";
import { Input } from "@/app/components/ui/field";
import {
  BOARD_DUE_FILTERS,
  BOARD_SORTS,
  BOARD_STATUS_FILTERS,
  type BoardAssigneeFilter,
} from "@/app/contracts/enums";
import type { BoardFilters } from "@/app/contracts/responses";
import {
  ASSIGNEE_LABELS,
  BOARD_COPY,
  DEFAULT_FILTER_SET,
  DUE_LABELS,
  PRIORITY_ORDER,
  SORT_LABELS,
  STATUS_LABELS,
  activeFilterCount,
  toggleValue,
} from "@/lib/boards";
import { TagChecklist } from "@/app/components/tags/TagChecklist";
import type { ListTagsApi } from "@/app/components/tags/TagFilter";
import { TAG_COPY } from "@/lib/tags";
import { cn } from "@/lib/utils";

/** How long the search box waits after the last key before it saves. */
export const SEARCH_SAVE_MS = 500;

const PILL =
  "inline-flex min-h-9 items-center rounded-full border px-3 text-sm font-bold leading-5 transition-colors duration-fast " +
  "focus-visible:[outline-style:solid] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus-ring";
const PILL_ON = "border-accent-fill bg-accent-subtle text-accent-text";
const PILL_OFF = "border-border bg-surface-raised text-secondary hover:bg-surface-sunken";
const LEGEND = "mb-2 font-heading text-sm leading-5 text-primary [font-weight:var(--w-heading)]";

export function Pill({ on, onClick, children, disabled }: { on: boolean; onClick: () => void; children: React.ReactNode; disabled?: boolean }) {
  return (
    <button type="button" aria-pressed={on} onClick={onClick} disabled={disabled} className={cn(PILL, on ? PILL_ON : PILL_OFF, disabled && "opacity-60")}>
      {children}
    </button>
  );
}

/**
 * One choice of many, as a real radio group: native radios (visually hidden) inside pill labels, so the
 * arrow keys move and select (as ModeRadios).
 */
export function RadioPills<T extends string>({
  label,
  options,
  value,
  labels,
  onChange,
  disabled,
}: {
  label: string;
  options: readonly T[];
  value: T;
  labels: Record<T, string>;
  onChange: (next: T) => void;
  disabled?: boolean;
}) {
  const name = useId();
  return (
    <div role="radiogroup" aria-label={label} className="flex flex-wrap gap-2">
      {options.map((o) => (
        <label
          key={o}
          className={cn(
            PILL,
            "cursor-pointer has-[:focus-visible]:[outline-style:solid] has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-focus-ring",
            o === value ? PILL_ON : PILL_OFF,
            disabled && "cursor-default opacity-60"
          )}
        >
          <input type="radio" className="sr-only" name={name} value={o} checked={o === value} disabled={disabled} onChange={() => onChange(o)} />
          {labels[o]}
        </label>
      ))}
    </div>
  );
}

/**
 * The board's filter controls (handover "Filter {board}"): search, Status, Priority, Due, Assignee (shared
 * boards), Clear all, Sort. Every change saves at once, except the search box, which saves after a pause.
 */
export function BoardFiltersPanel({
  boardTitle,
  value,
  shared,
  onChange,
  tags,
  disabled = false,
}: {
  boardTitle: string;
  value: BoardFilters;
  shared: boolean;
  onChange: (next: BoardFilters) => void;
  /** FEAT-26: my tag filter of this board. */
  tags?: ListTagsApi;
  /** The saved filters haven't loaded: nothing can change yet (a change would overwrite them). */
  disabled?: boolean;
}) {
  const f = value.filters;
  const [q, setQ] = useState(f.q);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  /** The search typed but not saved yet (null: nothing waiting). */
  const pending = useRef<string | null>(null);
  const latest = useRef({ value, onChange });
  latest.current = { value, onChange };

  // Saves the search still waiting. It reads only refs, so the unmount effect below has no stale closure.
  const flush = useCallback(() => {
    clearTimeout(timer.current);
    const next = pending.current;
    pending.current = null;
    if (next === null) return;
    const cur = latest.current.value;
    if (cur.filters.q !== next) latest.current.onChange({ ...cur, filters: { ...cur.filters, q: next } });
  }, []);

  // A saved search that changes elsewhere (Clear, a chip) shows here too.
  useEffect(() => setQ(f.q), [f.q]);
  // Closing the panel (popover, sheet, "Show n tasks", another board) saves a search still waiting.
  useEffect(() => flush, [flush]);

  const typeQ = (next: string) => {
    setQ(next);
    pending.current = next;
    clearTimeout(timer.current);
    timer.current = setTimeout(flush, SEARCH_SAVE_MS);
  };
  const set = (filters: BoardFilters["filters"]) => onChange({ ...value, filters });

  return (
    <div className="flex flex-col gap-4">
      <div className="relative">
        <label htmlFor={`board-q-${boardTitle}`} className="sr-only">
          {BOARD_COPY.searchBoard}
        </label>
        <Search aria-hidden="true" strokeWidth={2} className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-secondary" />
        <Input
          id={`board-q-${boardTitle}`}
          className="pl-9"
          placeholder={BOARD_COPY.searchBoard}
          value={q}
          onChange={(e) => typeQ(e.target.value)}
          disabled={disabled}
          autoComplete="off"
          maxLength={100}
        />
      </div>

      <fieldset>
        <legend className={LEGEND}>{BOARD_COPY.status}</legend>
        <div className="flex flex-wrap gap-2">
          {BOARD_STATUS_FILTERS.map((s) => (
            <Pill key={s} disabled={disabled} on={f.status.includes(s)} onClick={() => set({ ...f, status: toggleValue(f.status, s, BOARD_STATUS_FILTERS) })}>
              {STATUS_LABELS[s]}
            </Pill>
          ))}
        </div>
      </fieldset>

      <fieldset>
        <legend className={LEGEND}>{BOARD_COPY.priority}</legend>
        <div className="flex flex-wrap gap-2">
          {PRIORITY_ORDER.map((p) => (
            <Pill key={p} disabled={disabled} on={f.priority.includes(p)} onClick={() => set({ ...f, priority: toggleValue(f.priority, p, PRIORITY_ORDER) })}>
              {p}
            </Pill>
          ))}
        </div>
      </fieldset>

      <fieldset>
        <legend className={LEGEND}>{BOARD_COPY.due}</legend>
        <div className="flex flex-wrap gap-2">
          {BOARD_DUE_FILTERS.map((d) => (
            <Pill key={d} disabled={disabled} on={f.due.includes(d)} onClick={() => set({ ...f, due: toggleValue(f.due, d, BOARD_DUE_FILTERS) })}>
              {DUE_LABELS[d]}
            </Pill>
          ))}
        </div>
      </fieldset>

      {shared ? (
        <fieldset>
          <legend className={LEGEND}>{BOARD_COPY.assignee}</legend>
          <RadioPills
            label={BOARD_COPY.assignee}
            options={["me", "anyone"] as const satisfies readonly BoardAssigneeFilter[]}
            value={f.assignee}
            labels={ASSIGNEE_LABELS}
            disabled={disabled}
            onChange={(assignee) => set({ ...f, assignee })}
          />
        </fieldset>
      ) : null}

      {tags?.available ? (
        <fieldset className="min-w-0">
          <legend className={LEGEND}>{TAG_COPY.tags}</legend>
          <TagChecklist tags={tags.tags} counts={tags.counts} picked={tags.picked} onChange={tags.set} />
        </fieldset>
      ) : null}

      <fieldset>
        <legend className={LEGEND}>{BOARD_COPY.sort}</legend>
        <RadioPills
          label={BOARD_COPY.sort}
          options={BOARD_SORTS}
          value={value.sort}
          labels={SORT_LABELS}
          disabled={disabled}
          onChange={(sort) => onChange({ ...value, sort })}
        />
      </fieldset>

      <div>
        <Button
          variant="text"
          disabled={disabled || (activeFilterCount(f) === 0 && !q && !tags?.on)}
          onClick={() => {
            clearTimeout(timer.current);
            pending.current = null;
            setQ("");
            if (tags?.on) tags.clear();
            if (activeFilterCount(f) > 0) set(DEFAULT_FILTER_SET);
          }}
        >
          {BOARD_COPY.clearAll}
        </Button>
      </div>
    </div>
  );
}
