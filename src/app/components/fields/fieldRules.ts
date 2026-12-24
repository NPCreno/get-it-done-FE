import { TASK_PRIORITIES } from "@/app/contracts/enums";
import { cn } from "@/lib/utils";
import { controlClasses } from "@/app/components/ui/field";
import { LAYER } from "@/app/components/ui/layers";

/*
 * R5 (board 14): the rules and class strings of the task creator's fields, kept pure so they are tested
 * without a DOM. `InputBox` and its parts draw them; its props and its eight types are unchanged.
 */

/** Lato 700 14/20 above the control, 6 px gap (the field's flex gap). */
export const FIELD_LABEL = "font-body text-sm leading-5 font-bold text-primary";
/** " (optional)" at the end of a label: 400, `text-secondary`. */
export const FIELD_OPTIONAL = "font-normal text-secondary";

/** The control (board 14 `.input`): the kit's control plus board 14's disabled opacity (0.5). */
export function fieldControl(invalid = false): string {
  return cn(controlClasses(invalid), "disabled:opacity-50");
}

/** A button drawn as the control (dropdown and date triggers): the value row, ring while open. */
export function fieldTrigger(invalid = false): string {
  return cn(
    fieldControl(invalid),
    "flex items-center gap-[10px] text-left cursor-pointer",
    "data-[state=open]:[outline-style:solid] data-[state=open]:outline-2 data-[state=open]:outline-offset-2 data-[state=open]:outline-focus-ring"
  );
}

/** The raised menu card (board 14 `.menu`): dropdown lists and the date popover. */
export const FIELD_MENU = `${LAYER.popover} rounded-card border border-border bg-surface-raised text-primary shadow-raised font-body`;

const OPTIONAL = " (optional)";

/** "Description (optional)" → the label and whether it ends with the quieter " (optional)". */
export function splitOptional(label: string): { text: string; optional: boolean } {
  return label.endsWith(OPTIONAL) ? { text: label.slice(0, -OPTIONAL.length), optional: true } : { text: label, optional: false };
}

export type PriorityLevel = "low" | "medium" | "high";

/** Priority flags (lucide `Flag`): Low `text-secondary`, Medium `text-primary`, High `accent-text` filled. Never red. */
export const PRIORITY_FLAG: Record<PriorityLevel, { className: string; filled: boolean }> = {
  low: { className: "text-secondary", filled: false },
  medium: { className: "text-primary", filled: false },
  high: { className: "text-accent-text", filled: true },
};

export interface OptionLike {
  name: string;
  color?: string;
  project_id?: string;
  group?: string;
}

export type OptionMark = { kind: "dot"; color: string } | { kind: "flag"; level: PriorityLevel } | null;

/**
 * The leading mark of a dropdown option: a colour dot for an option with a colour (projects), a flag for a
 * priority name without one, else nothing (Status, Repeat every).
 */
export function optionMark(option: OptionLike): OptionMark {
  if (option.color) return { kind: "dot", color: option.color };
  if (!option.project_id && (TASK_PRIORITIES as readonly string[]).includes(option.name)) {
    return { kind: "flag", level: option.name.toLowerCase() as PriorityLevel };
  }
  return null;
}

/** Ungrouped options first, then each group (in first-seen order) under its heading ("Shared with me"). */
export function groupOptions<T extends { group?: string }>(options: readonly T[]): { group: string | null; options: T[] }[] {
  const out: { group: string | null; options: T[] }[] = [{ group: null, options: [] }];
  for (const o of options) {
    const g = o.group ?? null;
    let bucket = out.find((b) => b.group === g);
    if (!bucket) {
      bucket = { group: g, options: [] };
      out.push(bucket);
    }
    bucket.options.push(o);
  }
  return out.filter((b) => b.options.length > 0);
}

/** The weekday toggles: M T W T F S S, named Monday…Sunday (the form keeps the full names). */
export const WEEKDAY_TOGGLES = [
  { value: "Monday", label: "M" },
  { value: "Tuesday", label: "T" },
  { value: "Wednesday", label: "W" },
  { value: "Thursday", label: "T" },
  { value: "Friday", label: "F" },
  { value: "Saturday", label: "S" },
  { value: "Sunday", label: "S" },
] as const;

/** Adds or removes a day, keeping the order the days were picked in (as before). */
export function toggleDay(selected: readonly string[], day: string): string[] {
  return selected.includes(day) ? selected.filter((d) => d !== day) : [...selected, day];
}

/** Repeat days can be picked only when Repeat every is Week. */
export function weekdaysEnabled(repeatEvery: string): boolean {
  return repeatEvery === "Week";
}

/** A weekday toggle (board 14 `.wd`): 44 px round; on = `accent-fill`. */
export function weekdayClasses(on: boolean): string {
  return cn(
    "flex h-11 min-w-0 max-w-11 flex-1 items-center justify-center rounded-full border p-0 font-body text-sm font-bold leading-none",
    "focus-visible:[outline-style:solid] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus-ring",
    "cursor-pointer disabled:cursor-not-allowed",
    on ? "border-accent-fill bg-accent-fill text-on-accent" : "border-border-strong bg-surface-raised text-primary"
  );
}
