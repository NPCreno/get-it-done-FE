'use client'
import { useState } from 'react'
import { cn } from '@/lib/utils'
import { toggleDay, weekdayClasses, WEEKDAY_TOGGLES } from '@/app/components/fields/fieldRules'

/**
 * R5 (board 14): seven round 44 px toggles (M T W T F S S, named Monday…Sunday, `aria-pressed`) in a group
 * named by the field label. Disabled, the whole group is at 0.5.
 */
export default function WeekdaySelector({
  onChange,
  defaultSelected = [],
  isDisabled = false,
  labelId,
  errorId,
}: {
  onChange?: (days: string[]) => void
  defaultSelected?: string[]
  isDisabled?: boolean
  /** Control wiring from InputBox: ids of the label and error elements. */
  labelId?: string
  errorId?: string
}) {
  const [selected, setSelected] = useState<string[]>(defaultSelected)

  return (
    <div
      role="group"
      aria-labelledby={labelId}
      aria-describedby={errorId}
      className={cn('flex gap-1', isDisabled && 'opacity-50')}
    >
      {WEEKDAY_TOGGLES.map((day) => {
        const on = selected.includes(day.value)
        return (
          <button
            key={day.value}
            type="button"
            aria-pressed={on}
            aria-label={day.value}
            disabled={isDisabled}
            onClick={() => {
              const updated = toggleDay(selected, day.value)
              setSelected(updated)
              onChange?.(updated)
            }}
            className={weekdayClasses(on)}
          >
            {day.label}
          </button>
        )
      })}
    </div>
  )
}
