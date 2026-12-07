import React, { useId } from "react";
import { FieldHint } from "@/app/components/ui/field";
import { cn } from "@/lib/utils";
import { DatePicker } from "./datePicker";
import { CustomDropdownMenu } from "./dropdown";
import { DatePickerWithTime } from "./datePickerWithTime";
import WeekdaySelector from "./weekdaySelector";
import { FIELD_LABEL, FIELD_OPTIONAL, fieldControl, splitOptional } from "./fields/fieldRules";
export interface DropdownOption {
  name: string;
  color?: string;
  project_id?: string;
  /** Options with a group are listed under that heading, after the ungrouped ones. */
  group?: string;
}

interface InputBoxProps {
  label?: string;
  placeholder: string;
  value: {
    name: string;
    color?: string;
    project_id?: string;
  };
  /** Text, date and weekday inputs. */
  onChange?: (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => void;
  /** Dropdowns: receives the chosen option directly (no synthetic event). */
  onSelect?: (option: DropdownOption) => void;
  type?: "text" | "textarea" | "date" | "dropdown" | "weekdayselector" | "datewithtime" | 'password' | 'email';
  error?: string;
  disabled?: boolean;
  onBlur?: (e: React.FocusEvent<HTMLInputElement | HTMLTextAreaElement>) => void;
  isLabelVisible?: boolean;
  dropdownptions?: {
    name: string;
    color?: string;
    title?: string;
    project_id?: string;
    group?: string;
  }[];
  customClass?: string;
  labelCustomClass?: string;
  isLanding?: boolean;
  onKeyDown?: (e: React.KeyboardEvent<HTMLInputElement>) => void;
  autoFocus?: boolean;
  ref?: React.RefObject<HTMLInputElement | null>;
}

/**
 * R5 (board 14): one field. The label sits above (Lato 700 14/20, 6 px gap; a trailing " (optional)" is quieter),
 * the control is 44 px on the kit's control style, and an error is a 2 px `error` border plus an icon and text
 * under it. Props and the eight types are unchanged, so every caller keeps working.
 */
export default function InputBox({
  label,
  placeholder,
  value,
  onChange,
  onSelect,
  type = "text",
  error,
  disabled,
  onBlur,
  isLabelVisible = true,
  dropdownptions,
  customClass,
  labelCustomClass,
  isLanding,
  onKeyDown,
  autoFocus,
  ref
}: InputBoxProps) {
  // Programmatic label and error wiring. Value, handlers and ref are unchanged.
  const id = useId();
  const labelId = `${id}-label`;
  const errorId = `${id}-error`;
  const isNativeControl = type === "text" || type === "password" || type === "email" || type === "textarea";
  const describedBy = error ? errorId : undefined;
  const invalid = !!error;
  const parts = label ? splitOptional(label) : null;
  const labelClass = cn(FIELD_LABEL, isLanding && "text-accent-text", !isLabelVisible && "sr-only", labelCustomClass);
  const labelText = parts ? (
    <>
      {parts.text}
      {parts.optional ? (
        <>
          {" "}
          <span className={FIELD_OPTIONAL}>(optional)</span>
        </>
      ) : null}
    </>
  ) : null;

  const dateChange = (date: Date) => {
    const syntheticEvent = {
      target: { value: date.toISOString() },
    } as React.ChangeEvent<HTMLInputElement>;
    onChange?.(syntheticEvent);
  };

  return (
    <div className="flex w-full min-w-0 flex-col gap-1.5">
      {parts && (
        isNativeControl ? (
          <label id={labelId} htmlFor={id} className={labelClass}>
            {labelText}
          </label>
        ) : (
          // Buttons and groups have no native label association; the control points back here with aria-labelledby.
          <span id={labelId} className={labelClass}>
            {labelText}
          </span>
        )
      )}

      {(type === "text" || type === "password" || type === "email")? (
        <input
          value={value.name ?? ""}
          onChange={onChange}
          type={type}
          id={id}
          aria-invalid={invalid}
          aria-describedby={describedBy}
          onBlur={onBlur}
          className={cn(fieldControl(invalid), customClass)}
          placeholder={placeholder}
          disabled={disabled}
          onKeyDown={onKeyDown}
          // eslint-disable-next-line jsx-a11y/no-autofocus -- pass-through; callers opt in only right after a user action
          autoFocus={autoFocus}
          ref={ref}
        />
      ) : type === "textarea" ? (
        <textarea
          value={value.name ?? ""}
          onChange={onChange}
          id={id}
          aria-invalid={invalid}
          aria-describedby={describedBy}
          onBlur={onBlur}
          className={cn(fieldControl(invalid), "block min-h-[76px] max-h-[200px] resize-y py-[10px]", customClass)}
          placeholder={placeholder}
          disabled={disabled}
        />
      ) : type === "date" ? (
        <DatePicker
          date={value.name ? new Date(value.name) : undefined}
          setDate={dateChange}
          placeholder={placeholder}
          customClass={customClass}
          id={id}
          labelId={labelId}
          errorId={describedBy}
          invalid={invalid}
          disabled={disabled}
        />
      ) : type === "datewithtime" ? (
        <DatePickerWithTime
          date={value.name ? new Date(value.name) : undefined}
          setDate={dateChange}
          placeholder={placeholder}
          customClass={customClass}
          id={id}
          labelId={labelId}
          errorId={describedBy}
          invalid={invalid}
          disabled={disabled}
        />
      ) : type === "weekdayselector" ? (
        <WeekdaySelector
          onChange={(days: string[]) => {
            const syntheticEvent = {
              target: { name: days.join(","), value: days.join(",") },
            } as React.ChangeEvent<HTMLInputElement>;
            onChange?.(syntheticEvent);
          }}
          defaultSelected={value.name ? value.name.split(",") : []}
          isDisabled={disabled}
          labelId={labelId}
          errorId={describedBy}
        />
      ) : type === "dropdown" ? (
        <CustomDropdownMenu
          placeholder={placeholder}
          options={dropdownptions ?? []}
          selectedOption={value}
          disabled={disabled}
          setSelectedOption={(option) => onSelect?.(option)}
          id={id}
          labelId={labelId}
          errorId={describedBy}
          invalid={invalid}
        />
      ) : (
        <></>
      )}

      {error && (
        <FieldHint tone="error" id={errorId}>
          {error}
        </FieldHint>
      )}
    </div>
  );
}
