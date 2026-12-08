import * as React from "react";
import { Check, CircleAlert, Clock } from "lucide-react";
import { cn } from "@/lib/utils";

/*
 * R1 kit, the server-rendered pieces of board 02: inline alert, card, badge, avatar, progress (bar and daily
 * segments) and the empty state. No client hooks here.
 */

/* ------------------------------------------------------------------ InlineAlert */

export type AlertTone = "error" | "success";

/**
 * A sunken box with an icon and one sentence. The error icon is `error`, the text stays `text-primary`, so the
 * sentence reads at full contrast; success uses a `success` tick. Error is announced (`role="alert"`).
 */
export const InlineAlert = React.forwardRef<
  HTMLDivElement,
  { tone: AlertTone; children: React.ReactNode; className?: string; tabIndex?: number }
>(function InlineAlert({ tone, children, className, tabIndex }, ref) {
  const Icon = tone === "error" ? CircleAlert : Check;
  return (
    <div
      ref={ref}
      tabIndex={tabIndex}
      role={tone === "error" ? "alert" : "status"}
      className={cn(
        "flex items-start gap-2.5 rounded-control border border-border bg-surface-sunken px-[14px] py-3 font-body text-sm leading-5 text-primary",
        // A focus target after a failed submit (R2): focused by script, so no ring of its own.
        tabIndex !== undefined && "focus:outline-none",
        className
      )}
    >
      <Icon aria-hidden="true" strokeWidth={2} className={cn("size-5 shrink-0", tone === "error" ? "text-error" : "text-success")} />
      <span>{children}</span>
    </div>
  );
});

/* ------------------------------------------------------------------ Card */

/** Elevation 0: `surface-raised`, a 1 px `border`, the theme's card radius (Calm 14). No shadow. */
export const Card = React.forwardRef<HTMLDivElement, React.HTMLAttributes<HTMLDivElement> & { as?: "div" | "article" | "section" }>(
  ({ className, as: Tag = "div", ...props }, ref) => (
    <Tag ref={ref} className={cn("rounded-card border border-border bg-surface-raised text-primary", className)} {...props} />
  )
);
Card.displayName = "Card";

/* ------------------------------------------------------------------ Badge */

export type BadgeTone = "neutral" | "accent" | "done" | "overdue";

/**
 * A pill (Lato 700 14/20). Neutral is `surface-sunken` / `text-secondary`; accent is `accent-subtle` /
 * `accent-text`; done adds a tick in `success`. Overdue is the NEUTRAL badge with a clock: never red (board 01).
 */
export function Badge({ tone = "neutral", children, className }: { tone?: BadgeTone; children: React.ReactNode; className?: string }) {
  return (
    <span
      className={cn(
        "inline-flex min-h-6 items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-0.5 font-body text-sm font-bold leading-5",
        tone === "accent" ? "bg-accent-subtle text-accent-text" : "bg-surface-sunken text-secondary",
        tone === "done" && "text-success",
        className
      )}
    >
      {tone === "done" && <Check aria-hidden="true" strokeWidth={2} className="size-4 shrink-0" />}
      {tone === "overdue" && <Clock aria-hidden="true" strokeWidth={2} className="size-4 shrink-0" />}
      {children}
    </span>
  );
}

/* ------------------------------------------------------------------ Avatar */

export type AvatarSize = "lg" | "md" | "sm";

const AVATAR_SIZE: Record<AvatarSize, string> = {
  lg: "size-14 text-xl",
  md: "size-9 text-sm",
  sm: "size-7 text-xs",
};

/** "Rence Divina" → "RD"; one word → its first two letters; nothing → "?". */
export function initialsOf(name: string | null | undefined): string {
  const words = (name ?? "").trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return "?";
  if (words.length === 1) return words[0].slice(0, 2).toUpperCase();
  return (words[0][0] + words[words.length - 1][0]).toUpperCase();
}

/**
 * Initials on `accent-subtle` in `accent-text` (Poppins 600). Sizes 56 / 36 / 28. Decorative by default: the
 * name is always next to it or in the control's label.
 */
export function Avatar({ name, size = "md", className, label }: { name: string | null | undefined; size?: AvatarSize; className?: string; label?: string }) {
  return (
    <span
      role={label ? "img" : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
      className={cn(
        "grid shrink-0 place-items-center rounded-full bg-accent-subtle font-btn font-semibold leading-none text-accent-text",
        AVATAR_SIZE[size],
        className
      )}
    >
      {initialsOf(name)}
    </span>
  );
}

/* ------------------------------------------------------------------ Progress */

/** A bar: 8 px `border` track, `accent` fill. Pair it with a text value; `label` names it for screen readers. */
export function ProgressBar({ value, label, className }: { value: number; label: string; className?: string }) {
  const pct = Math.max(0, Math.min(100, Math.round(value)));
  return (
    <div
      role="progressbar"
      aria-valuenow={pct}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-label={label}
      className={cn("h-2 overflow-hidden rounded-full bg-border", className)}
    >
      <span className="block h-full rounded-full bg-accent" style={{ width: `${pct}%` }} />
    </div>
  );
}

/**
 * The daily segments: one segment per task, done ones in `completed`. Hidden from screen readers, because it
 * is always paired with a text value ("4 of 5 done").
 */
export function DailySegments({ done, total, className, segmentClassName, offClassName }: {
  done: number;
  total: number;
  className?: string;
  /** R6 (board 18's `.segs`): the segment's height, say. */
  segmentClassName?: string;
  /** R6: the colour of a segment not done yet (default `border`). */
  offClassName?: string;
}) {
  return (
    <div aria-hidden="true" className={cn("flex gap-1", className)} data-segments={total}>
      {Array.from({ length: Math.max(0, total) }, (_, i) => (
        <span key={i} className={cn("h-2 flex-1 rounded-full", segmentClassName, i < done ? "bg-completed" : (offClassName ?? "bg-border"))} />
      ))}
    </div>
  );
}

/* ------------------------------------------------------------------ EmptyState */

/** A card with a 48 px sunken icon disc, a heading, one short paragraph and an optional action. */
export function EmptyState({ icon, title, body, action, className, headingLevel = 2 }: {
  icon: React.ReactNode;
  title: string;
  /** Optional (R4: "You're all caught up." is a title alone). */
  body?: React.ReactNode;
  action?: React.ReactNode;
  className?: string;
  headingLevel?: 2 | 3 | 4;
}) {
  const H = `h${headingLevel}` as "h2" | "h3" | "h4";
  return (
    <Card className={cn("flex flex-col items-start gap-3 px-8 py-10", className)}>
      <span aria-hidden="true" className="grid size-12 place-items-center rounded-full bg-surface-sunken text-secondary [&_svg]:size-5">
        {icon}
      </span>
      <H className="font-heading text-xl leading-[26px] tracking-[-.01em] [font-weight:var(--w-heading)]">{title}</H>
      {body ? <p className="max-w-[46ch] font-body text-base leading-6 text-secondary">{body}</p> : null}
      {action ? <div className="mt-2">{action}</div> : null}
    </Card>
  );
}
