"use client";
import * as React from "react";
import { Check, CircleAlert } from "lucide-react";
import { cn } from "@/lib/utils";

/**
 * R1 kit fields (board 02 "Input and select"): 44 px controls, the label above (Lato 700 14/20), a 1 px
 * `border-strong` outline, the focus ring, and the error state (a 2 px `error` border plus an icon and a text
 * hint). A success hint is green with a tick. Field notes draws 48 px fields with a 1.5 px outline and a 14 px
 * radius (D3): those come from `--h-field`, `--bw-field` and `--r-field`.
 */

/** Classes shared by the text input and the select trigger. `invalid` swaps to the error border. */
export function controlClasses(invalid = false): string {
  return cn(
    "w-full min-h-[var(--h-field)] rounded-field bg-surface-raised text-primary font-body text-base leading-6",
    "placeholder:text-secondary",
    "focus-visible:[outline-style:solid] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus-ring",
    "disabled:cursor-not-allowed disabled:opacity-45",
    invalid
      ? "border-2 border-error px-[13px]"
      : "border border-border-strong [border-width:var(--bw-field)] px-[14px]"
  );
}

export const fieldLabelClasses = "font-body text-sm leading-5 font-bold text-primary";

export interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  invalid?: boolean;
}

/*
 * UX-06b: iOS Safari draws a native date or time input at its own minimum width and centres its value, so
 * `w-full` alone lets it spill out of a narrow dialog. These let it shrink to its box and keep the value left.
 */
export const NATIVE_DATE_FIX =
  "min-w-0 max-w-full appearance-none [-webkit-appearance:none] text-left [&::-webkit-date-and-time-value]:text-left [&::-webkit-date-and-time-value]:min-h-6";

const NATIVE_DATE_TYPES = new Set(["date", "time", "datetime-local", "month", "week"]);

export function inputTypeClasses(type: string | undefined): string {
  return type && NATIVE_DATE_TYPES.has(type) ? NATIVE_DATE_FIX : "";
}

export const Input = React.forwardRef<HTMLInputElement, InputProps>(({ className, invalid, type, ...props }, ref) => (
  <input
    ref={ref}
    type={type}
    aria-invalid={invalid || undefined}
    className={cn(controlClasses(invalid), inputTypeClasses(type), className)}
    {...props}
  />
));
Input.displayName = "Input";

export type HintTone = "neutral" | "error" | "success";

/** The line under a field. Error and success carry an icon, so colour is never the only signal. */
export function FieldHint({ tone = "neutral", id, children }: { tone?: HintTone; id?: string; children: React.ReactNode }) {
  return (
    <span
      id={id}
      className={cn(
        "flex items-start gap-1.5 font-body text-sm leading-5",
        tone === "error" ? "text-error" : tone === "success" ? "text-success" : "text-secondary"
      )}
    >
      {tone === "error" && <CircleAlert aria-hidden="true" className="mt-0.5 size-4 shrink-0" strokeWidth={2} />}
      {tone === "success" && <Check aria-hidden="true" className="mt-0.5 size-4 shrink-0" strokeWidth={2} />}
      <span>{children}</span>
    </span>
  );
}

export interface TextFieldProps extends Omit<InputProps, "invalid"> {
  label: string;
  /** Neutral hint under the field. */
  hint?: React.ReactNode;
  /** Error text: turns the border red and replaces the hint. */
  error?: React.ReactNode;
  /** Success text, shown when there is no error. */
  success?: React.ReactNode;
}

/** Label above, the input, and one hint line (error > success > neutral), wired with aria-describedby. */
export const TextField = React.forwardRef<HTMLInputElement, TextFieldProps>(
  ({ label, hint, error, success, id, className, ...props }, ref) => {
    const auto = React.useId();
    const inputId = id ?? auto;
    const hintId = `${inputId}-hint`;
    const tone: HintTone = error ? "error" : success ? "success" : "neutral";
    const text = error ?? success ?? hint;
    return (
      <div className={cn("flex flex-col gap-1.5", className)}>
        <label htmlFor={inputId} className={fieldLabelClasses}>
          {label}
        </label>
        <Input ref={ref} id={inputId} invalid={Boolean(error)} aria-describedby={text ? hintId : undefined} {...props} />
        {text ? (
          <FieldHint tone={tone} id={hintId}>
            {text}
          </FieldHint>
        ) : null}
      </div>
    );
  }
);
TextField.displayName = "TextField";
