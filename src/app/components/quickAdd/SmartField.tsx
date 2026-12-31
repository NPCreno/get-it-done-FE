"use client";
import * as React from "react";
import { cn } from "@/lib/utils";
import { LINE_MAX } from "@/lib/quickAdd";
import type { SmartText } from "./useSmartText";

/*
 * The mirror under the text and the text itself must break lines at the same places, so they share every class that
 * sets the type. 16 px, or iOS zooms the page on focus.
 */
const TYPE = "font-body text-base leading-7 tracking-normal whitespace-pre-wrap [overflow-wrap:anywhere]";

export interface SmartFieldProps extends Omit<React.TextareaHTMLAttributes<HTMLTextAreaElement>, "value" | "onChange" | "onKeyDown"> {
  smart: SmartText;
  onEnter: (e: { shift: boolean; mod: boolean }) => void;
  /** Runs first; return true when the key was used (the suggestions). */
  onKey?: (e: React.KeyboardEvent<HTMLTextAreaElement>) => boolean;
  onCaret?: (caret: number) => void;
}

/**
 * FEAT-24: the box you type in. The words that were understood get a dotted underline from a mirror of the text drawn
 * behind it, which also makes the box as tall as a long title needs. Enter never makes a new line.
 */
export const SmartField = React.forwardRef<HTMLTextAreaElement, SmartFieldProps>(
  ({ smart, onEnter, onKey, onCaret, className, ...props }, ref) => {
    const { text, parsed } = smart;
    const marks: React.ReactNode[] = [];
    let from = 0;
    for (const p of parsed.parts) {
      marks.push(text.slice(from, p.start));
      marks.push(
        <span key={p.start} data-part={p.kind} className="underline decoration-[var(--text-secondary)] decoration-dotted decoration-2 underline-offset-[5px]">
          {text.slice(p.start, p.end)}
        </span>
      );
      from = p.end;
    }
    marks.push(text.slice(from));

    const caretOf = (el: HTMLTextAreaElement) => onCaret?.(el.selectionEnd);

    return (
      <span className={cn("relative block min-w-0", className)}>
        <span aria-hidden="true" className={cn(TYPE, "pointer-events-none block text-transparent")}>
          {marks}
          {"\u200b"}
        </span>
        <textarea
          ref={ref}
          rows={1}
          maxLength={LINE_MAX}
          autoComplete="off"
          enterKeyHint="done"
          {...props}
          value={text}
          onChange={(e) => {
            // Some phone keyboards send a line break and no Enter key.
            const broke = (e.nativeEvent as InputEvent).inputType === "insertLineBreak";
            smart.setText(broke ? text : e.target.value.replace(/\s*[\r\n]+\s*/g, " "));
            caretOf(e.target);
            if (broke) onEnter({ shift: false, mod: false });
          }}
          onSelect={(e) => caretOf(e.currentTarget)}
          onKeyDown={(e) => {
            if (e.nativeEvent.isComposing || onKey?.(e)) return;
            if (e.key === "Enter") {
              e.preventDefault();
              if (!e.repeat) onEnter({ shift: e.shiftKey, mod: e.ctrlKey || e.metaKey });
              return;
            }
            // Backspace right after an understood word keeps the word as text; the next one deletes.
            const el = e.currentTarget;
            if (e.key === "Backspace" && !e.ctrlKey && !e.metaKey && !e.altKey && el.selectionStart === el.selectionEnd) {
              const part = parsed.parts.find((p) => p.end === el.selectionEnd);
              if (!part) return;
              e.preventDefault();
              smart.undo(part.kind, part.tag);
            }
          }}
          className={cn(
            TYPE,
            "absolute inset-0 block size-full resize-none overflow-hidden border-0 bg-transparent p-0 text-primary placeholder:text-secondary focus:outline-none"
          )}
        />
      </span>
    );
  }
);
SmartField.displayName = "SmartField";
