"use client";
import { useId } from "react";
import { Check } from "lucide-react";
import { FieldHint, fieldLabelClasses } from "@/app/components/ui/field";
import { PROJECT_COLORS, type ProjectColor } from "@/lib/projectColors";
import { cn } from "@/lib/utils";
import { pickedColorName } from "./colorTileRules";

/**
 * UX-06: the project colour as a row of tiles (it was a dropdown). Native radios, so arrow keys move the
 * choice and the group has one name. Each tile is 44 px (the hit area) and shows the colour itself; the
 * picked one gets an `accent-text` ring and a check on a `surface-raised` disc, readable on every pastel in
 * every theme and mode. The colours are data (`PROJECT_COLORS`), so they are inline styles, not tokens.
 */
export function ColorTiles({ value, onPick, error }: { value: string; onPick: (color: ProjectColor) => void; error?: string }) {
  const id = useId();
  const legendId = `${id}-legend`;
  const hintId = `${id}-hint`;
  const picked = pickedColorName(value);
  return (
    <fieldset
      className="m-0 flex min-w-0 flex-col gap-1.5 border-0 p-0"
      aria-describedby={error ? hintId : undefined}
      aria-invalid={error ? true : undefined}
    >
      <legend id={legendId} className={cn(fieldLabelClasses, "mb-1.5 flex w-full items-baseline justify-between p-0")}>
        <span>Color</span>
        <span aria-hidden="true" className="font-normal text-secondary">
          {picked ?? "None picked"}
        </span>
      </legend>
      <div className="flex flex-wrap gap-2">
        {PROJECT_COLORS.map((c) => {
          const on = picked === c.name;
          return (
            <label
              key={c.name}
              title={c.name}
              className={cn(
                "relative grid size-11 cursor-pointer place-items-center rounded-control border border-border-strong",
                "transition-transform duration-fast ease-in-soft motion-safe:hover:scale-105",
                "has-[:focus-visible]:[outline-style:solid] has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-focus-ring",
                on && "[outline-style:solid] outline-2 outline-offset-2 outline-accent-text"
              )}
              style={{ backgroundColor: c.color }}
            >
              <input
                type="radio"
                name={`${id}-color`}
                value={c.name}
                checked={on}
                onChange={() => onPick(c)}
                aria-label={c.name}
                className="sr-only"
              />
              {on ? (
                <span aria-hidden="true" className="grid size-6 place-items-center rounded-full bg-surface-raised text-primary shadow-raised">
                  <Check className="size-4" strokeWidth={3} />
                </span>
              ) : null}
            </label>
          );
        })}
      </div>
      {error ? (
        <FieldHint tone="error" id={hintId}>
          {error}
        </FieldHint>
      ) : null}
    </fieldset>
  );
}
