"use client"

import * as React from "react"
import { ChevronLeft, ChevronRight } from "lucide-react"
import { Button } from "@/app/components/ui/button"
import { cn } from "@/lib/utils"
import { addMonths, CALENDAR_WEEKDAYS, calendarMonth, dayKey, dayName, moveDay, startOfDay } from "./calendar"

interface MonthView {
  year: number
  month: number
}

/** One month to pick a day from: the date fields' calendar, and the table's due date (FEAT-27). */
export function MonthGrid({
  now,
  selected,
  view,
  onView: setView,
  focusKey,
  onFocusKey: setFocusKey,
  onPick: pick,
  gridRef,
  from = null,
  min,
  max = null,
}: {
  now: Date
  selected: Date | null
  view: MonthView
  onView: (v: MonthView) => void
  /** The day in the tab order (`dayKey`). */
  focusKey: string
  onFocusKey: (key: string) => void
  onPick: (day: Date, shift: boolean) => void
  gridRef: React.RefObject<HTMLDivElement | null>
  /** FEAT-33: a first day; the days from it to `selected` are shaded. */
  from?: Date | null
  /** Null: any day. Left out, the pickers keep today's rule: no day before today. */
  min?: Date | null
  max?: Date | null
}) {
  const minDate = min === undefined ? startOfDay(now) : min
  const first = from && selected && dayKey(from) < dayKey(selected) ? dayKey(from) : null
  const last = first && selected ? dayKey(selected) : null
  const moveFocus = React.useRef(false)

  React.useEffect(() => {
    if (!moveFocus.current) return
    moveFocus.current = false
    gridRef.current?.querySelector<HTMLButtonElement>(`[data-day="${focusKey}"]`)?.focus()
  }, [focusKey, view, gridRef])

  const month = calendarMonth(view.year, view.month, { today: now, selected, minDate, maxDate: max })
  // One day button is in the tab order: the focused one if shown, else the chosen day, today or the first.
  const tabbable =
    month.cells.find((c) => c.key === focusKey && !c.disabled) ??
    month.cells.find((c) => c.selected && !c.disabled) ??
    month.cells.find((c) => c.today) ??
    month.cells.find((c) => !c.outside && !c.disabled) ??
    month.cells[0]

  const onGridKey = (e: React.KeyboardEvent, from: Date) => {
    const next = moveDay(from, e.key)
    if (!next) return
    e.preventDefault()
    moveFocus.current = true
    setFocusKey(dayKey(next))
    if (next.getMonth() !== view.month || next.getFullYear() !== view.year) {
      setView({ year: next.getFullYear(), month: next.getMonth() })
    }
  }

  return (
    <>
      <div className="flex items-center justify-between">
        <Button
          variant="ghost"
          size="icon"
          className="size-9"
          aria-label="Previous month"
          onClick={() => setView(addMonths(view.year, view.month, -1))}
        >
          <ChevronLeft aria-hidden="true" strokeWidth={2} />
        </Button>
        <span aria-live="polite" className="font-heading text-base leading-[22px] [font-weight:var(--w-heading)]">
          {month.label}
        </span>
        <Button
          variant="ghost"
          size="icon"
          className="size-9"
          aria-label="Next month"
          onClick={() => setView(addMonths(view.year, view.month, 1))}
        >
          <ChevronRight aria-hidden="true" strokeWidth={2} />
        </Button>
      </div>
      <div ref={gridRef} role="group" aria-label={month.label} className="grid grid-cols-7 gap-[2px] text-center font-body text-sm leading-5">
        {CALENDAR_WEEKDAYS.map((d) => (
          <abbr key={d.long} title={d.long} className="grid h-7 place-items-center font-bold text-secondary no-underline">
            {d.short}
          </abbr>
        ))}
        {month.cells.map((c) => {
          const end = c.selected || c.key === first
          const inside = !!first && !!last && c.key > first && c.key < last
          return (
          <button
            key={c.key}
            type="button"
            data-day={c.key}
            tabIndex={c === tabbable ? 0 : -1}
            disabled={c.disabled}
            aria-label={c.key === first ? `${dayName(c.date)}, start` : dayName(c.date)}
            aria-pressed={end || inside}
            aria-current={c.today ? "date" : undefined}
            onClick={(e) => pick(c.date, e.shiftKey)}
            onKeyDown={(e) => onGridKey(e, c.date)}
            className={cn(
              "grid h-9 place-items-center",
              inside ? "rounded-control" : "rounded-full",
              "focus-visible:[outline-style:solid] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus-ring",
              end
                ? "bg-accent-fill font-bold text-on-accent"
                : cn(
                    "text-primary enabled:hover:bg-surface-sunken",
                    inside && "bg-accent-subtle",
                    (c.outside || c.disabled) && "text-secondary opacity-60",
                    c.today && "shadow-[inset_0_0_0_1px_var(--border-strong)]"
                  ),
              c.disabled ? "cursor-not-allowed" : "cursor-pointer"
            )}
          >
            {c.day}
          </button>
          )
        })}
      </div>
    </>
  )
}
