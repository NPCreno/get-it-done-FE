"use client"

import * as React from "react"
import * as PopoverPrimitive from "@radix-ui/react-popover"
import { Calendar as CalendarIcon, ChevronLeft, ChevronRight } from "lucide-react"
import { cn } from "@/lib/utils"
import { Button } from "@/app/components/ui/button"
import { Popover, PopoverTrigger } from "@/app/components/shadcn/popover"
import { FIELD_LABEL, FIELD_MENU, fieldControl, fieldTrigger } from "@/app/components/fields/fieldRules"
import {
  addMonths,
  atTime,
  CALENDAR_WEEKDAYS,
  calendarMonth,
  dayKey,
  dayName,
  moveDay,
  parseTime,
  startOfDay,
  timeOf,
} from "@/app/components/fields/calendar"
import { fieldDate, fieldDateTime } from "@/lib/whenLabel"

/*
 * The popover is Radix's own Content, not the shadcn wrapper: the wrapper's `rounded-md`/`shadow-md` are not
 * merged away by `cn` (tailwind-merge does not know `rounded-card`/`shadow-raised`), so CSS order would draw a
 * 6 px corner instead of board 14's 14 px card. The motion classes are the wrapper's.
 */
const POPOVER_MOTION =
  "outline-none origin-[--radix-popover-content-transform-origin] data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0 data-[state=closed]:zoom-out-95 data-[state=open]:zoom-in-95 data-[side=bottom]:slide-in-from-top-2 data-[side=top]:slide-in-from-bottom-2"

/*
 * R5 (board 14): the date fields. The trigger is a button drawn as the control: a `text-secondary` calendar
 * icon, then "Mon 16 Nov 2026" (`date`) or "Wed 18 Nov, 17:00" (`datewithtime`), or the placeholder. The
 * popover opens below and flips or shifts to stay on screen (Radix). Inside: the month header, the Monday-first
 * grid (36 px round days; other-month days quieter; today ringed; the chosen day `accent-fill`) and, for
 * `datewithtime`, a Time field and "Done". A day is always local midnight before its time is set, so a date
 * picked without a time goes out as local midnight (BUG-09b).
 */

interface DatePickerProps {
  date?: Date
  setDate: (date: Date) => void
  customClass?: string
  placeholder?: string
  /** Control wiring from InputBox: id of the trigger, label and error elements. */
  id?: string
  labelId?: string
  errorId?: string
  invalid?: boolean
  disabled?: boolean
}

interface CalendarFieldProps extends DatePickerProps {
  withTime: boolean
  /** "Today" for the grid (tests and the dev preview pin it). Defaults to now. */
  today?: Date
}

/** "Today" for every calendar below it; only the dev board preview sets it (to the board's 16 Nov 2026). */
export const CalendarTodayContext = React.createContext<Date | null>(null)

export function DatePicker(props: DatePickerProps) {
  return <CalendarField {...props} withTime={false} />
}

const NO_TIME = { hours: 0, minutes: 0 }

export function CalendarField({ date, setDate, customClass, placeholder, id, labelId, errorId, invalid, disabled, withTime, today }: CalendarFieldProps) {
  const [open, setOpen] = React.useState(false)
  const pinned = React.useContext(CalendarTodayContext)
  const now = today ?? pinned ?? new Date()
  // The pickers keep today's rule: no day before today.
  const minDate = startOfDay(now)
  const initial = date ?? now
  const [view, setView] = React.useState({ year: initial.getFullYear(), month: initial.getMonth() })
  const [focusKey, setFocusKey] = React.useState<string>(dayKey(date ?? now))
  const [timeText, setTimeText] = React.useState(date ? timeOf(date) : "00:00")
  const gridRef = React.useRef<HTMLDivElement>(null)
  const moveFocus = React.useRef(false)

  // Each opening starts at the chosen day (or today) and its time.
  const onOpenChange = (next: boolean) => {
    if (next) {
      const start = date ?? now
      setView({ year: start.getFullYear(), month: start.getMonth() })
      setFocusKey(dayKey(start))
      setTimeText(date ? timeOf(date) : "00:00")
    }
    setOpen(next)
  }

  React.useEffect(() => {
    if (!moveFocus.current) return
    moveFocus.current = false
    gridRef.current?.querySelector<HTMLButtonElement>(`[data-day="${focusKey}"]`)?.focus()
  }, [focusKey, view])

  const month = calendarMonth(view.year, view.month, { today: now, selected: date ?? null, minDate })
  // One day button is in the tab order: the focused one if shown, else the chosen day, today or the first.
  const tabbable =
    month.cells.find((c) => c.key === focusKey && !c.disabled) ??
    month.cells.find((c) => c.selected && !c.disabled) ??
    month.cells.find((c) => c.today) ??
    month.cells.find((c) => !c.outside && !c.disabled) ??
    month.cells[0]

  const pick = (day: Date) => {
    const time = withTime ? parseTime(timeText) ?? NO_TIME : NO_TIME
    setDate(atTime(day, time))
    setFocusKey(dayKey(day))
    if (!withTime) setOpen(false)
  }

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

  const onTimeChange = (text: string) => {
    setTimeText(text)
    const t = parseTime(text)
    if (t && date) setDate(atTime(date, t))
  }

  const label = date ? (withTime ? fieldDateTime(date) : fieldDate(date)) : null

  return (
    <Popover open={open} onOpenChange={onOpenChange}>
      <PopoverTrigger asChild>
        <button
          type="button"
          id={id}
          aria-labelledby={labelId && id ? `${labelId} ${id}` : undefined}
          aria-describedby={errorId}
          aria-haspopup="dialog"
          disabled={disabled}
          className={fieldTrigger(invalid)}
        >
          <CalendarIcon aria-hidden="true" strokeWidth={2} className="size-5 shrink-0 text-secondary" />
          {label ? (
            <span className="min-w-0 flex-1 truncate">{label}</span>
          ) : (
            <span className="min-w-0 flex-1 truncate text-secondary">{placeholder}</span>
          )}
        </button>
      </PopoverTrigger>
      <PopoverPrimitive.Portal>
        <PopoverPrimitive.Content
          side="bottom"
          align="start"
          sideOffset={6}
          collisionPadding={8}
          aria-label={withTime ? "Choose a date and time" : "Choose a date"}
          onOpenAutoFocus={(e) => {
            // Focus the chosen day (or today), not the "Previous month" button.
            e.preventDefault()
            gridRef.current?.querySelector<HTMLButtonElement>('[tabindex="0"]')?.focus()
          }}
          className={cn(
            FIELD_MENU,
            POPOVER_MOTION,
            "flex w-[max(var(--radix-popover-trigger-width),296px)] max-w-[calc(100vw-16px)] flex-col gap-3 p-[14px]",
            customClass
          )}
        >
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
            {month.cells.map((c) => (
              <button
                key={c.key}
                type="button"
                data-day={c.key}
                tabIndex={c === tabbable ? 0 : -1}
                disabled={c.disabled}
                aria-label={dayName(c.date)}
                aria-pressed={c.selected}
                aria-current={c.today ? "date" : undefined}
                onClick={() => pick(c.date)}
                onKeyDown={(e) => onGridKey(e, c.date)}
                className={cn(
                  "grid h-9 place-items-center rounded-full",
                  "focus-visible:[outline-style:solid] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus-ring",
                  c.selected
                    ? "bg-accent-fill font-bold text-on-accent"
                    : cn(
                        "text-primary enabled:hover:bg-surface-sunken",
                        (c.outside || c.disabled) && "text-secondary opacity-60",
                        c.today && "shadow-[inset_0_0_0_1px_var(--border-strong)]"
                      ),
                  c.disabled ? "cursor-not-allowed" : "cursor-pointer"
                )}
              >
                {c.day}
              </button>
            ))}
          </div>
          {withTime ? (
            <div className="flex items-center gap-2 border-t border-border pt-3">
              <label htmlFor={`${id}-time`} className={cn(FIELD_LABEL, "flex-1")}>
                Time
              </label>
              <input
                id={`${id}-time`}
                type="text"
                inputMode="numeric"
                autoComplete="off"
                placeholder="HH:MM"
                value={timeText}
                onChange={(e) => onTimeChange(e.target.value)}
                onBlur={() => {
                  const t = parseTime(timeText)
                  setTimeText(t ? timeOf(atTime(new Date(), t)) : date ? timeOf(date) : "00:00")
                }}
                className={cn(fieldControl(false), "w-24")}
              />
              <PopoverPrimitive.Close asChild>
                <Button variant="primary">Done</Button>
              </PopoverPrimitive.Close>
            </div>
          ) : null}
        </PopoverPrimitive.Content>
      </PopoverPrimitive.Portal>
    </Popover>
  )
}
