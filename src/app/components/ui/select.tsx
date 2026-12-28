"use client";
import * as React from "react";
import * as SelectPrimitive from "@radix-ui/react-select";
import { Check, ChevronDown, ChevronUp } from "lucide-react";
import { cn } from "@/lib/utils";
import { controlClasses, FieldHint, fieldLabelClasses } from "./field";
import { LAYER } from "./layers";

/**
 * R1 kit Select (board 02): the trigger looks like the input (chevron down; chevron up and the focus ring while
 * open), the list is a raised card (elevation 1, 4 px padding) of nav-item rows; the selected row is
 * `accent-subtle` with a tick. Radix Select gives the listbox semantics and keyboard.
 */
export interface SelectOption {
  value: string;
  label: string;
}

export interface SelectProps {
  label: string;
  options: SelectOption[];
  value?: string;
  defaultValue?: string;
  onValueChange?: (value: string) => void;
  placeholder?: string;
  hint?: React.ReactNode;
  error?: React.ReactNode;
  disabled?: boolean;
  /** Open by default (the gallery draws the open state). */
  defaultOpen?: boolean;
  id?: string;
  className?: string;
}

export function Select({ label, options, value, defaultValue, onValueChange, placeholder, hint, error, disabled, defaultOpen, id, className }: SelectProps) {
  const auto = React.useId();
  const triggerId = id ?? auto;
  const labelId = `${triggerId}-label`;
  const hintId = `${triggerId}-hint`;
  const text = error ?? hint;
  return (
    <div className={cn("flex flex-col gap-1.5", className)}>
      <span id={labelId} className={fieldLabelClasses}>
        {label}
      </span>
      <SelectPrimitive.Root value={value} defaultValue={defaultValue} onValueChange={onValueChange} disabled={disabled} defaultOpen={defaultOpen}>
        <SelectPrimitive.Trigger
          id={triggerId}
          aria-labelledby={labelId}
          aria-describedby={text ? hintId : undefined}
          aria-invalid={error ? true : undefined}
          className={cn(
            controlClasses(Boolean(error)),
            "group flex items-center justify-between gap-2 text-left cursor-pointer",
            "data-[state=open]:[outline-style:solid] data-[state=open]:outline-2 data-[state=open]:outline-offset-2 data-[state=open]:outline-focus-ring",
            "data-[placeholder]:text-secondary"
          )}
        >
          <SelectPrimitive.Value placeholder={placeholder} />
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
            sideOffset={6}
            className={`${LAYER.popover} min-w-[var(--radix-select-trigger-width)] rounded-card border border-border bg-surface-raised p-1 shadow-raised`}
          >
            <SelectPrimitive.Viewport className="flex flex-col">
              {options.map((o) => (
                <SelectPrimitive.Item
                  key={o.value}
                  value={o.value}
                  className={cn(
                    "flex min-h-11 cursor-pointer select-none items-center justify-between gap-3 rounded-control px-3 outline-none",
                    "font-body text-base font-bold leading-6 text-secondary",
                    "data-[highlighted]:bg-surface-sunken data-[highlighted]:text-primary",
                    "data-[state=checked]:bg-accent-subtle data-[state=checked]:text-primary"
                  )}
                >
                  <SelectPrimitive.ItemText>{o.label}</SelectPrimitive.ItemText>
                  <SelectPrimitive.ItemIndicator>
                    <Check aria-hidden="true" className="size-5" strokeWidth={2} />
                  </SelectPrimitive.ItemIndicator>
                </SelectPrimitive.Item>
              ))}
            </SelectPrimitive.Viewport>
          </SelectPrimitive.Content>
        </SelectPrimitive.Portal>
      </SelectPrimitive.Root>
      {text ? (
        <FieldHint tone={error ? "error" : "neutral"} id={hintId}>
          {text}
        </FieldHint>
      ) : null}
    </div>
  );
}
