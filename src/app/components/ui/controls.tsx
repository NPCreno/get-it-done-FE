"use client";
import * as React from "react";
import Link from "next/link";
import { Check } from "lucide-react";
import { cn } from "@/lib/utils";

/*
 * R1 kit, the client controls of board 02: tabs, nav item, switch, radio card; R2 adds the checkbox.
 */

const FOCUS = "focus-visible:[outline-style:solid] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus-ring";

/* ------------------------------------------------------------------ Tabs */

export interface TabItem {
  value: string;
  label: string;
}

/**
 * A sunken track (4 px padding) with a raised selected tab (1 px `border` ring). Tabs are 40 px, Poppins 600 14.
 * WAI-ARIA tabs: arrow keys, Home and End move and select; only the selected tab is in the tab order.
 */
export function Tabs({ items, value, onValueChange, label, className, tabClassName, idBase }: {
  items: TabItem[];
  value: string;
  onValueChange: (value: string) => void;
  label: string;
  className?: string;
  /** Extra classes on every tab (board 08 pads its tabs 14 px, board 02 16 px). */
  tabClassName?: string;
  /** Prefix for tab ids, so a panel can use `aria-labelledby={`${idBase}-${value}`}`. */
  idBase?: string;
}) {
  const auto = React.useId();
  const base = idBase ?? auto;
  const refs = React.useRef<(HTMLButtonElement | null)[]>([]);
  const move = (index: number) => {
    const i = (index + items.length) % items.length;
    onValueChange(items[i].value);
    refs.current[i]?.focus();
  };
  const current = items.findIndex((t) => t.value === value);
  return (
    <div
      role="tablist"
      aria-label={label}
      className={cn("inline-flex gap-1 rounded-[calc(var(--r-ctl)+2px)] bg-surface-sunken p-1", className)}
    >
      {items.map((t, i) => {
        const on = t.value === value;
        return (
          <button
            key={t.value}
            ref={(el) => { refs.current[i] = el; }}
            id={`${base}-${t.value}`}
            type="button"
            role="tab"
            aria-selected={on}
            tabIndex={on ? 0 : -1}
            onClick={() => onValueChange(t.value)}
            onKeyDown={(e) => {
              if (e.key === "ArrowRight") { e.preventDefault(); move(current + 1); }
              else if (e.key === "ArrowLeft") { e.preventDefault(); move(current - 1); }
              else if (e.key === "Home") { e.preventDefault(); move(0); }
              else if (e.key === "End") { e.preventDefault(); move(items.length - 1); }
            }}
            className={cn(
              "min-h-10 rounded-control px-4 font-btn text-sm font-semibold leading-none transition-colors duration-base",
              FOCUS,
              tabClassName,
              on ? "bg-surface-raised text-primary shadow-[0_0_0_1px_var(--border)]" : "text-secondary hover:text-primary"
            )}
          >
            {t.label}
          </button>
        );
      })}
    </div>
  );
}

/* ------------------------------------------------------------------ NavItem */

/** A nav item is active on its own route and on any route under it (`/projects/12` → Projects). */
export function isActivePath(pathname: string | null | undefined, href: string): boolean {
  if (!pathname) return false;
  const path = pathname.split(/[?#]/)[0].replace(/\/+$/, "") || "/";
  const target = href.replace(/\/+$/, "") || "/";
  return path === target || path.startsWith(`${target}/`);
}

export interface NavItemProps {
  href: string;
  label: string;
  icon: React.ReactNode;
  active?: boolean;
  /** An unread count; 0 or undefined shows nothing. */
  count?: number;
  /** The screen-reader text of the count ("3 unread"). */
  countLabel?: string;
  /**
   * `full`: label and count pill. `rail`: the 76 px rail (label visually hidden but still the link's name,
   * the count a dot). `shell`: the board 07 sidebar, a rail from 768 px and full from 1200 px.
   */
  mode?: NavItemMode;
  /** @deprecated use `mode="rail"`. */
  compact?: boolean;
  onClick?: () => void;
  className?: string;
}

export type NavItemMode = "full" | "rail" | "shell";

/** The classes per mode; `shell` switches at the board's 1200 px container width (`desk:`). */
export function navItemModeClasses(mode: NavItemMode) {
  if (mode === "rail") return { box: "w-11 justify-center p-0", label: "sr-only", pill: "hidden", dot: "" };
  if (mode === "shell")
    return {
      box: "w-11 justify-center p-0 desk:w-auto desk:justify-start desk:px-3",
      label: "sr-only desk:not-sr-only",
      pill: "hidden desk:inline-block",
      dot: "desk:hidden",
    };
  return { box: "px-3", label: "", pill: "", dot: "hidden" };
}

/** A count as drawn: "3"; more than 99 reads "99+". */
export function countText(count: number): string {
  return count > 99 ? "99+" : String(count);
}

/**
 * 44 px, Lato 700 16, `text-secondary`. Active: an `accent-subtle` pill, `text-primary`, the icon in
 * `accent-text`, `aria-current="page"`. The count is an `accent-subtle` pill pushed to the right; in the rail
 * a 10 px `accent` dot top-right. Either way its words ("3 unread") are part of the link's name.
 */
export function NavItem({ href, label, icon, active = false, count, countLabel, mode, compact = false, onClick, className }: NavItemProps) {
  const showCount = typeof count === "number" && count > 0;
  const m = navItemModeClasses(mode ?? (compact ? "rail" : "full"));
  return (
    <Link
      href={href}
      onClick={onClick}
      aria-current={active ? "page" : undefined}
      className={cn(
        "relative flex min-h-11 items-center gap-3 rounded-control font-body text-base font-bold leading-6 no-underline transition-colors duration-fast",
        FOCUS,
        m.box,
        active ? "bg-accent-subtle text-primary" : "text-secondary hover:bg-surface-sunken hover:text-primary",
        className
      )}
    >
      <span aria-hidden="true" className={cn("shrink-0 [&_svg]:size-5", active && "text-accent-text")}>
        {icon}
      </span>
      <span className={m.label || undefined}>{label}</span>
      {showCount ? (
        <>
          <span aria-hidden="true" className={cn("ml-auto h-6 min-w-6 rounded-full bg-accent-subtle px-2 text-center font-body text-sm font-bold leading-6 text-accent-text", m.pill)}>
            {countText(count)}
          </span>
          <span aria-hidden="true" className={cn("absolute right-1.5 top-1.5 size-2.5 rounded-full bg-accent", m.dot)} />
          <span className="sr-only">{`, ${countLabel ?? countText(count)}`}</span>
        </>
      ) : null}
    </Link>
  );
}

/* ------------------------------------------------------------------ Switch */

/** 44 × 26: `border-strong` off with a white knob; `accent-fill` on with an `on-accent` knob. */
export const Switch = React.forwardRef<HTMLButtonElement, {
  checked: boolean;
  onCheckedChange: (checked: boolean) => void;
  label?: string;
  labelledBy?: string;
  disabled?: boolean;
  id?: string;
}>(({ checked, onCheckedChange, label, labelledBy, disabled, id }, ref) => (
  <button
    ref={ref}
    id={id}
    type="button"
    role="switch"
    aria-checked={checked}
    aria-label={label}
    aria-labelledby={labelledBy}
    disabled={disabled}
    onClick={() => onCheckedChange(!checked)}
    className={cn(
      "relative h-[26px] w-11 shrink-0 rounded-full p-0 transition-colors duration-fast disabled:opacity-45",
      FOCUS,
      checked ? "bg-accent-fill" : "bg-border-strong"
    )}
  >
    <span
      aria-hidden="true"
      className={cn(
        "absolute top-[3px] size-5 rounded-full transition-[left] duration-fast ease-in-soft motion-reduce:transition-none",
        checked ? "left-[21px] bg-on-accent" : "left-[3px] bg-knob"
      )}
    />
  </button>
));
Switch.displayName = "Switch";

/* ------------------------------------------------------------------ Checkbox */

/**
 * R2 (plan 55-R2 addendum, "Remember me"): a native checkbox, so the label, Space and form semantics work as
 * usual. A 20 px box with a 6 px radius: `border-strong` on `surface-raised` unticked, `accent-fill` with an
 * `on-accent` tick when ticked. The label is body-sm (14/20) in `text-secondary`; the row is 44 px tall, so the
 * whole label is the hit area.
 */
export const Checkbox = React.forwardRef<
  HTMLInputElement,
  Omit<React.InputHTMLAttributes<HTMLInputElement>, "type"> & { label: React.ReactNode }
>(({ label, className, id, ...props }, ref) => {
  const auto = React.useId();
  const inputId = id ?? auto;
  return (
    <label htmlFor={inputId} className={cn("inline-flex min-h-11 cursor-pointer items-center gap-2.5 self-start", className)}>
      <span className="relative grid size-5 shrink-0 place-items-center">
        <input
          ref={ref}
          id={inputId}
          type="checkbox"
          className={cn(
            "peer size-5 cursor-pointer appearance-none rounded-[6px] border border-border-strong bg-surface-raised",
            "transition-colors duration-fast checked:border-accent-fill checked:bg-accent-fill disabled:cursor-not-allowed disabled:opacity-45",
            FOCUS
          )}
          {...props}
        />
        <Check
          aria-hidden="true"
          strokeWidth={3}
          className="pointer-events-none absolute hidden size-3.5 text-on-accent peer-checked:block"
        />
      </span>
      <span className="font-body text-sm leading-5 text-secondary">{label}</span>
    </label>
  );
});
Checkbox.displayName = "Checkbox";

/* ------------------------------------------------------------------ RadioCard */

export interface RadioCardOption {
  value: string;
  label: string;
  icon: React.ReactNode;
}

/**
 * A row of cards (14 px padding, `border-strong`, raised). The selected one has a 2 px `accent-text` border on
 * `accent-subtle`, its icon in `accent-text`. Native radios, so arrow keys and the group name work as usual.
 */
export function RadioCards({ name, legend, options, value, onValueChange, className }: {
  name: string;
  legend: string;
  options: RadioCardOption[];
  value: string;
  onValueChange: (value: string) => void;
  className?: string;
}) {
  return (
    <fieldset className={cn("m-0 min-w-0 border-0 p-0", className)}>
      <legend className="sr-only">{legend}</legend>
      <div className="flex flex-nowrap gap-2">
        {options.map((o) => {
          const on = o.value === value;
          return (
            <label
              key={o.value}
              className={cn(
                "relative flex flex-1 cursor-pointer flex-col gap-2.5 rounded-card bg-surface-raised",
                "has-[:focus-visible]:[outline-style:solid] has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-focus-ring",
                on ? "border-2 border-accent-text bg-accent-subtle p-[13px]" : "border border-border-strong p-[14px]"
              )}
            >
              <input type="radio" name={name} value={o.value} checked={on} onChange={() => onValueChange(o.value)} className="sr-only" />
              <span aria-hidden="true" className={cn("[&_svg]:size-5", on && "text-accent-text")}>
                {o.icon}
              </span>
              <span className="font-body text-sm font-bold leading-5">{o.label}</span>
            </label>
          );
        })}
      </div>
    </fieldset>
  );
}
