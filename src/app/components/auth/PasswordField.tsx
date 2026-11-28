"use client";
import * as React from "react";
import { Eye, EyeOff } from "lucide-react";
import { Button } from "@/app/components/ui/button";
import { FieldHint, Input, fieldLabelClasses, type HintTone } from "@/app/components/ui/field";
import { cn } from "@/lib/utils";

export interface PasswordFieldProps extends Omit<React.InputHTMLAttributes<HTMLInputElement>, "type"> {
  label: string;
  /** Right of the label (board 06: "Forgot password?" on log in). */
  labelAside?: React.ReactNode;
  hint?: { tone: HintTone; text: string } | null;
}

/**
 * Board 06's password field: the kit input with 48 px of right padding and a 44 px icon button ("Show
 * password" / "Hide password") inside its right edge, in `text-secondary`. The hint below is the kit's.
 */
export const PasswordField = React.forwardRef<HTMLInputElement, PasswordFieldProps>(
  ({ label, labelAside, hint, id, className, ...props }, ref) => {
    const auto = React.useId();
    const inputId = id ?? auto;
    const hintId = `${inputId}-hint`;
    const [shown, setShown] = React.useState(false);
    return (
      <div className={cn("flex flex-col gap-1.5", className)}>
        {labelAside ? (
          <div className="flex items-center justify-between">
            <label htmlFor={inputId} className={fieldLabelClasses}>
              {label}
            </label>
            {labelAside}
          </div>
        ) : (
          <label htmlFor={inputId} className={fieldLabelClasses}>
            {label}
          </label>
        )}
        <div className="relative">
          <Input
            ref={ref}
            id={inputId}
            type={shown ? "text" : "password"}
            invalid={hint?.tone === "error"}
            aria-describedby={hint ? hintId : undefined}
            className="pr-12"
            {...props}
          />
          <Button
            variant="ghost"
            size="icon"
            aria-label={shown ? "Hide password" : "Show password"}
            onClick={() => setShown((s) => !s)}
            className="absolute right-0 top-0 h-full text-secondary enabled:hover:bg-transparent enabled:hover:text-primary"
          >
            {shown ? <EyeOff aria-hidden="true" strokeWidth={2} /> : <Eye aria-hidden="true" strokeWidth={2} />}
          </Button>
        </div>
        {hint ? (
          <FieldHint tone={hint.tone} id={hintId}>
            {hint.text}
          </FieldHint>
        ) : null}
      </div>
    );
  }
);
PasswordField.displayName = "PasswordField";
