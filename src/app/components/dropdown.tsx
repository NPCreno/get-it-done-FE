"use client"

import * as React from "react"
import * as SelectPrimitive from "@radix-ui/react-select"
import { Check, ChevronDown, ChevronUp, Flag } from "lucide-react"
import { cn } from "@/lib/utils"
import {
  FIELD_MENU,
  fieldTrigger,
  groupOptions,
  optionMark,
  PRIORITY_FLAG,
  type OptionMark,
} from "@/app/components/fields/fieldRules"

/*
 * R5 (board 14): the dropdown field. The trigger is a button drawn as the control (the value with its leading
 * mark, or the placeholder; a 20 px chevron, up while open). The menu is the raised card with 44 px rows; the
 * selected row is `accent-subtle` with an `accent-text` tick. Radix Select gives `listbox`/`option` and the
 * keyboard, like the kit Select.
 */

/** The leading mark: a project colour dot or a priority flag. */
export function OptionMarkIcon({ mark }: { mark: OptionMark }) {
  if (!mark) return null
  if (mark.kind === "dot") {
    return <span aria-hidden="true" className="size-[10px] shrink-0 rounded-full" style={{ backgroundColor: mark.color }} />
  }
  const flag = PRIORITY_FLAG[mark.level]
  return (
    <Flag
      aria-hidden="true"
      strokeWidth={2}
      className={cn("size-5 shrink-0", flag.className)}
      fill={flag.filled ? "currentColor" : "none"}
    />
  )
}

export interface FieldSelectOption {
  value: string
  label: string
  mark?: OptionMark
  group?: string
}

export interface FieldSelectProps {
  options: FieldSelectOption[]
  /** The chosen option's value; "" (or a value not in the list with no `display`) shows the placeholder. */
  value: string
  onValueChange: (value: string) => void
  placeholder: string
  /** What the trigger shows for the value when it isn't in the list (a preselected project). */
  display?: { label: string; mark?: OptionMark }
  disabled?: boolean
  /** Control wiring: the trigger's id and the ids of its label and error elements. */
  id?: string
  labelId?: string
  errorId?: string
  invalid?: boolean
}

// Radix Select doesn't allow "" as an item value (it means "no value"), so every value is prefixed.
const enc = (v: string) => `v:${v}`
const dec = (v: string) => v.slice(2)

export function FieldSelect({ options, value, onValueChange, placeholder, display, disabled, id, labelId, errorId, invalid }: FieldSelectProps) {
  const chosen = options.find((o) => o.value === value)
  const shown = chosen ? { label: chosen.label, mark: chosen.mark ?? null } : display ? { label: display.label, mark: display.mark ?? null } : null
  const groups = groupOptions(options)
  return (
    <SelectPrimitive.Root
      value={shown && chosen ? enc(value) : ""}
      onValueChange={(v) => onValueChange(dec(v))}
      disabled={disabled}
    >
      <SelectPrimitive.Trigger
        id={id}
        aria-labelledby={labelId && id ? `${labelId} ${id}` : undefined}
        aria-describedby={errorId}
        aria-invalid={invalid || undefined}
        className={cn(fieldTrigger(invalid), "group")}
      >
        {shown ? (
          <>
            <OptionMarkIcon mark={shown.mark} />
            <span className="min-w-0 flex-1 truncate">{shown.label}</span>
          </>
        ) : (
          <span className="min-w-0 flex-1 truncate text-secondary">{placeholder}</span>
        )}
        {/* The trigger's name is its label and value; Radix's own value node stays empty and hidden. */}
        <span className="hidden">
          <SelectPrimitive.Value />
        </span>
        <SelectPrimitive.Icon asChild>
          <span className="shrink-0">
            <ChevronDown aria-hidden="true" className="size-5 group-data-[state=open]:hidden" strokeWidth={2} />
            <ChevronUp aria-hidden="true" className="hidden size-5 group-data-[state=open]:block" strokeWidth={2} />
          </span>
        </SelectPrimitive.Icon>
      </SelectPrimitive.Trigger>
      <SelectPrimitive.Portal>
        <SelectPrimitive.Content
          position="popper"
          side="bottom"
          align="start"
          sideOffset={6}
          collisionPadding={8}
          className={cn(
            FIELD_MENU,
            "w-[var(--radix-select-trigger-width)] max-h-[min(320px,var(--radix-select-content-available-height))] overflow-hidden p-1"
          )}
        >
          <SelectPrimitive.Viewport className="flex flex-col">
            {groups.map((g) => (
              <SelectPrimitive.Group key={g.group ?? ""} className="flex flex-col">
                {g.group ? (
                  <SelectPrimitive.Label className="px-[10px] pb-1 pt-2 font-body text-sm font-bold leading-5 text-secondary">
                    {g.group}
                  </SelectPrimitive.Label>
                ) : null}
                {g.options.map((o) => (
                  <SelectPrimitive.Item
                    key={o.value}
                    value={enc(o.value)}
                    className={cn(
                      "flex min-h-11 cursor-pointer select-none items-center gap-[10px] rounded-control px-[10px] outline-none",
                      "font-body text-base leading-6 text-primary",
                      "data-[highlighted]:bg-surface-sunken data-[state=checked]:bg-accent-subtle"
                    )}
                  >
                    <OptionMarkIcon mark={o.mark ?? null} />
                    <SelectPrimitive.ItemText>{o.label}</SelectPrimitive.ItemText>
                    <SelectPrimitive.ItemIndicator className="ml-auto text-accent-text">
                      <Check aria-hidden="true" className="size-5" strokeWidth={2} />
                    </SelectPrimitive.ItemIndicator>
                  </SelectPrimitive.Item>
                ))}
              </SelectPrimitive.Group>
            ))}
          </SelectPrimitive.Viewport>
        </SelectPrimitive.Content>
      </SelectPrimitive.Portal>
    </SelectPrimitive.Root>
  )
}

interface CustomDropdownMenuProps {
  options: {
    name: string;
    color?: string;
    project_id?: string;
    /** A heading shown above the first option of each group (FEAT-09 "Shared with me"). */
    group?: string;
  }[]
  selectedOption: {
    name: string;
    color?: string;
    project_id?: string;
  }
  setSelectedOption: (option: {name: string, color?: string, project_id?: string}) => void
  placeholder: string;
  disabled?: boolean;
  /** Control wiring from InputBox: id of the trigger, label and error elements. */
  id?: string;
  labelId?: string;
  errorId?: string;
  invalid?: boolean;
}

/** InputBox's `dropdown` type: options keyed by name (as before), drawn by `FieldSelect`. */
export function CustomDropdownMenu({
  options,
  selectedOption,
  setSelectedOption,
  placeholder,
  disabled,
  id,
  labelId,
  errorId,
  invalid,
}: CustomDropdownMenuProps) {
  const items: FieldSelectOption[] = options
    .filter((o) => o.name !== "")
    .map((o) => ({ value: o.name, label: o.name, mark: optionMark(o), group: o.group }))
  return (
    <FieldSelect
      options={items}
      value={selectedOption.name}
      display={selectedOption.name ? { label: selectedOption.name, mark: optionMark(selectedOption) } : undefined}
      onValueChange={(name) => {
        const selected = options.find((o) => o.name === name)
        if (selected) setSelectedOption({ name: selected.name, color: selected.color, project_id: selected.project_id })
      }}
      placeholder={placeholder}
      disabled={disabled}
      id={id}
      labelId={labelId}
      errorId={errorId}
      invalid={invalid}
    />
  )
}
