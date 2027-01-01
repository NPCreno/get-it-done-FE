import * as React from "react";
import { cn } from "@/lib/utils";

/** Board 11's section heading (Poppins 600 20/26 in Calm). */
export const SECTION_H = "font-heading [font-weight:var(--w-heading)] text-xl leading-[26px] tracking-[-.01em]";
/** A group label inside a section ("Theme", "Mode", "In the app"): Lato 700 14/20. */
export const GROUP_LABEL = "font-body text-sm font-bold leading-5 text-primary";

/**
 * Board 11's `section.set`: a border-top between sections, 32 px above and below (40 from 1200). From 1200 a
 * two-column grid (280 px header, 64 px gap); the header is the h2 and a muted line (max 36ch), the body is at
 * most 560 px with 16 px gaps.
 */
export function SettingsSection({
  id,
  title,
  description,
  children,
  headingRef,
  bodyClassName,
}: {
  id: string;
  title: string;
  description: React.ReactNode;
  children: React.ReactNode;
  /** A focus target when the body loses its focused element (a revoked token row, say). */
  headingRef?: React.Ref<HTMLHeadingElement>;
  bodyClassName?: string;
}) {
  return (
    <section
      aria-labelledby={id}
      className="grid gap-5 border-t border-border py-8 first-of-type:border-t-0 desk:grid-cols-[280px_minmax(0,1fr)] desk:gap-16 desk:py-10"
    >
      <div className="flex max-w-[36ch] flex-col gap-1.5">
        <h2 ref={headingRef} id={id} tabIndex={headingRef ? -1 : undefined} className={cn(SECTION_H, "scroll-mt-4 outline-none")}>
          {title}
        </h2>
        <p className="text-sm leading-5 text-secondary">{description}</p>
      </div>
      <div className={cn("flex min-w-0 max-w-[560px] flex-col gap-4", bodyClassName)}>{children}</div>
    </section>
  );
}
