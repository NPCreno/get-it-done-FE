"use client";
import { useEffect, useRef, useState } from "react";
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
import { cn } from "@/lib/utils";

/** How long the search box waits after the last key before it saves. */
export const SEARCH_SAVE_MS = 500;

const PILL =
  "inline-flex min-h-9 items-center rounded-full border px-3 text-sm font-bold leading-5 transition-colors duration-fast " +
  "focus-visible:[outline-style:solid] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus-ring";
const PILL_ON = "border-accent-fill bg-accent-subtle text-accent-text";
const PILL_OFF = "border-border bg-surface-raised text-secondary hover:bg-surface-sunken";
const LEGEND = "mb-2 font-heading text-sm leading-5 text-primary [font-weight:var(--w-heading)]";

function Pill({ on, onClick, children, role }: { on: boolean; onClick: () => void; children: React.ReactNode; role?: "radio" }) {
  return (
    <button
      type="button"
      role={role}
      aria-pressed={role ? undefined : on}
      aria-checked={role ? on : undefined}
      onClick={onClick}
      className={cn(PILL, on ? PILL_ON : PILL_OFF)}
    >
      {children}
    </button>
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
}: {
  boardTitle: string;
  value: BoardFilters;
  shared: boolean;
  onChange: (next: BoardFilters) => void;
}) {
  const f = value.filters;
  const [q, setQ] = useState(f.q);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const latest = useRef(value);
  latest.current = value;

  // A saved search that changes elsewhere (Clear, a chip) shows here too.
  useEffect(() => setQ(f.q), [f.q]);
  useEffect(() => () => clearTimeout(timer.current), []);

  const typeQ = (next: string) => {
    setQ(next);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => {
      const cur = latest.current;
      if (cur.filters.q !== next) onChange({ ...cur, filters: { ...cur.filters, q: next } });
    }, SEARCH_SAVE_MS);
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
          autoComplete="off"
          maxLength={100}
        />
      </div>

      <fieldset>
        <legend className={LEGEND}>{BOARD_COPY.status}</legend>
        <div className="flex flex-wrap gap-2">
          {BOARD_STATUS_FILTERS.map((s) => (
            <Pill key={s} on={f.status.includes(s)} onClick={() => set({ ...f, status: toggleValue(f.status, s, BOARD_STATUS_FILTERS) })}>
              {STATUS_LABELS[s]}
            </Pill>
          ))}
        </div>
      </fieldset>

      <fieldset>
        <legend className={LEGEND}>{BOARD_COPY.priority}</legend>
        <div className="flex flex-wrap gap-2">
          {PRIORITY_ORDER.map((p) => (
            <Pill key={p} on={f.priority.includes(p)} onClick={() => set({ ...f, priority: toggleValue(f.priority, p, PRIORITY_ORDER) })}>
              {p}
            </Pill>
          ))}
        </div>
      </fieldset>

      <fieldset>
        <legend className={LEGEND}>{BOARD_COPY.due}</legend>
        <div className="flex flex-wrap gap-2">
          {BOARD_DUE_FILTERS.map((d) => (
            <Pill key={d} on={f.due.includes(d)} onClick={() => set({ ...f, due: toggleValue(f.due, d, BOARD_DUE_FILTERS) })}>
              {DUE_LABELS[d]}
            </Pill>
          ))}
        </div>
      </fieldset>

      {shared ? (
        <fieldset>
          <legend className={LEGEND}>{BOARD_COPY.assignee}</legend>
          <div role="radiogroup" aria-label={BOARD_COPY.assignee} className="flex flex-wrap gap-2">
            {(["me", "anyone"] as BoardAssigneeFilter[]).map((a) => (
              <Pill key={a} role="radio" on={f.assignee === a} onClick={() => set({ ...f, assignee: a })}>
                {ASSIGNEE_LABELS[a]}
              </Pill>
            ))}
          </div>
        </fieldset>
      ) : null}

      <fieldset>
        <legend className={LEGEND}>{BOARD_COPY.sort}</legend>
        <div role="radiogroup" aria-label={BOARD_COPY.sort} className="flex flex-wrap gap-2">
          {BOARD_SORTS.map((s) => (
            <Pill key={s} role="radio" on={value.sort === s} onClick={() => onChange({ ...value, sort: s })}>
              {SORT_LABELS[s]}
            </Pill>
          ))}
        </div>
      </fieldset>

      <div>
        <Button
          variant="text"
          disabled={activeFilterCount(f) === 0 && !q}
          onClick={() => {
            clearTimeout(timer.current);
            setQ("");
            set(DEFAULT_FILTER_SET);
          }}
        >
          {BOARD_COPY.clearAll}
        </Button>
      </div>
    </div>
  );
}
