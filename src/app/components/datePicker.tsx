"use client"

import * as React from "react"
import * as PopoverPrimitive from "@radix-ui/react-popover"
import { Calendar as CalendarIcon } from "lucide-react"
import { cn } from "@/lib/utils"
import { Button } from "@/app/components/ui/button"
import { Popover, PopoverTrigger } from "@/app/components/shadcn/popover"
import { FIELD_LABEL, FIELD_MENU, fieldControl, fieldTrigger } from "@/app/components/fields/fieldRules"
import { MonthGrid } from "@/app/components/fields/MonthGrid"
import { atTime, dayKey, parseTime, startOfDay, timeOf } from "@/app/components/fields/calendar"
import { dayLabel, dayOf, daysText } from "@/lib/timeline"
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

/** FEAT-33: the first day, in the same field as the due date. */
export interface StartDay {
  start?: Date | null
  /** Left out: the field has one date only. */
  setStart?: (start: Date | null) => void
}

interface CalendarFieldProps extends DatePickerProps, StartDay {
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

export function CalendarField({ date, setDate, customClass, placeholder, id, labelId, errorId, invalid, disabled, withTime, today, start = null, setStart }: CalendarFieldProps) {
  const [open, setOpen] = React.useState(false)
  const pinned = React.useContext(CalendarTodayContext)
  const now = today ?? pinned ?? new Date()
  const initial = date ?? now
  const [view, setView] = React.useState({ year: initial.getFullYear(), month: initial.getMonth() })
  const [focusKey, setFocusKey] = React.useState<string>(dayKey(date ?? now))
  const [timeText, setTimeText] = React.useState(date ? timeOf(date) : "00:00")
  const gridRef = React.useRef<HTMLDivElement>(null)
  /** The next day picked is the first one. */
  const [picking, setPicking] = React.useState(false)
  const starts = setStart && date && start && dayOf(start) < dayOf(date) ? start : null

  // Each opening starts at the chosen day (or today) and its time.
  const onOpenChange = (next: boolean) => {
    if (next) {
      const start = date ?? now
      setView({ year: start.getFullYear(), month: start.getMonth() })
      setFocusKey(dayKey(start))
      setTimeText(date ? timeOf(date) : "00:00")
      setPicking(false)
    }
    setOpen(next)
  }

  const pick = (day: Date, shift: boolean) => {
    setFocusKey(dayKey(day))
    if (setStart && date && (picking || shift)) {
      if (dayOf(day) <= dayOf(date)) setStart(dayOf(day) === dayOf(date) ? null : startOfDay(day))
      return setPicking(false)
    }
    const time = withTime ? parseTime(timeText) ?? NO_TIME : NO_TIME
    setDate(atTime(day, time))
    if (starts && dayOf(day) <= dayOf(starts)) setStart?.(null)
    if (!withTime) setOpen(false)
  }

  const onTimeChange = (text: string) => {
    setTimeText(text)
    const t = parseTime(text)
    if (t && date) setDate(atTime(date, t))
  }

  const label = starts && date ? `${dayLabel(dayOf(starts))} → ${dayLabel(dayOf(date))}` : date ? (withTime ? fieldDateTime(date) : fieldDate(date)) : null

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
          <MonthGrid gridRef={gridRef} now={now} selected={date ?? null} view={view} onView={setView} focusKey={focusKey} onFocusKey={setFocusKey} onPick={pick} from={starts} min={picking ? null : undefined} max={picking ? date : null} />
          {setStart && date ? <StartRow start={starts} days={starts ? dayOf(date) - dayOf(starts) + 1 : 1} picking={picking} onPicking={setPicking} onClear={() => setStart(null)} /> : null}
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

/** "Add start day", or the day it starts and a way to take that away. */
function StartRow({ start, days, picking, onPicking, onClear }: { start: Date | null; days: number; picking: boolean; onPicking: (on: boolean) => void; onClear: () => void }) {
  return (
    <div className="flex min-h-9 items-center justify-between gap-2 border-t border-border pt-3 font-body text-sm leading-5">
      <Button variant="secondary" size="sm" aria-pressed={picking} className={cn(picking && "bg-accent-subtle")} onClick={() => onPicking(!picking)}>
        {start ? `Start: ${dayLabel(dayOf(start))}` : "Add start day"}
      </Button>
      {picking ? (
        <span role="status" className="text-right text-secondary">
          Pick the first day
        </span>
      ) : start ? (
        <>
          <span className="mr-auto text-secondary">{daysText(days)}</span>
          <Button variant="text" onClick={onClear}>
            No start
          </Button>
        </>
      ) : null}
    </div>
  )
}
