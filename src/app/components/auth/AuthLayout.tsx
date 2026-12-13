"use client";
import Link from "next/link";
import * as React from "react";
import ThemeWordmark from "@/app/components/brand/ThemeWordmark";
import { LogoTile } from "@/app/components/shell/LogoTile";
import { cn } from "@/lib/utils";
import { Check } from "lucide-react";
import { LOGO_HOME_LABEL, SIDE_PANEL } from "./authCopy";

/**
 * R2 (plan 55-R2): board 06's frame for log in, sign up and forgot password.
 * - Header 64 px, padding 16 → 32 (768) → 48 (1200): the logo; from 768 the "New here? / Have an account?" line.
 * - Body: the form column (`main`, max 440, centred; 24/16/48 below 768, then 72 top and bottom and centred
 *   vertically). From 1200 a two-column grid with the example summary on `accent-subtle`.
 * - The footer (© [Year] … [Legal link]) renders nothing until real legal links exist (plan 54 §0.3).
 */

const FOCUS = "focus-visible:[outline-style:solid] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus-ring";

/** Board 06 `.text-link`: bold, `accent-text`, underlined, a 44 px tall target. */
export const AUTH_TEXT_LINK = cn("inline-flex min-h-11 items-center rounded-control font-bold text-accent-text underline", FOCUS);
/** A link inside a sentence (the alert's "reset your password"). */
export const AUTH_INLINE_LINK = cn("rounded-[2px] text-accent-text underline", FOCUS);
/** Board 06 `.small.muted`. */
export const AUTH_SMALL = "text-sm leading-5 text-secondary";

export interface AuthAlt {
  lead: string;
  label: string;
  href: string;
}

/** "New here? Create an account" (a 14/20 muted line with a bold link). */
export function AuthAltLine({ alt, className }: { alt: AuthAlt; className?: string }) {
  return (
    <p className={cn(AUTH_SMALL, className)}>
      {alt.lead}{" "}
      <Link href={alt.href} className={AUTH_TEXT_LINK}>
        {alt.label}
      </Link>
    </p>
  );
}

/** The title block: Poppins 600 28/34, 34/40 from 768 (the theme's head font), and the muted subtitle. */
export function AuthTitle({ title, subtitle }: { title: string; subtitle?: string }) {
  return (
    <div className="flex flex-col gap-2">
      <h1 className="font-head [font-weight:var(--w-head)] text-[28px] leading-[34px] tracking-[-.015em] md:text-[34px] md:leading-10">
        {title}
      </h1>
      {subtitle ? <p className="text-secondary">{subtitle}</p> : null}
    </div>
  );
}

function SidePanel() {
  return (
    <aside aria-label={SIDE_PANEL.label} className="hidden items-center justify-center bg-accent-subtle p-12 desk:flex">
      <div className="flex w-full max-w-[400px] flex-col gap-4 rounded-card border border-border bg-surface-raised p-6">
        <p className={cn(AUTH_SMALL, "font-bold")}>{SIDE_PANEL.date}</p>
        <p className="font-head [font-weight:var(--w-head)] text-[40px] leading-10 tracking-[-.02em]">{SIDE_PANEL.headline}</p>
        <div className="flex flex-col gap-2.5">
          {SIDE_PANEL.rows.map((row) => (
            <p key={row} className="flex items-center gap-2.5">
              <span className="grid size-[22px] shrink-0 place-items-center rounded-full bg-completed text-on-completed">
                <Check aria-hidden="true" strokeWidth={3} className="size-3.5" />
              </span>
              {row}
            </p>
          ))}
        </div>
        <p className={AUTH_SMALL}>{SIDE_PANEL.focus}</p>
      </div>
    </aside>
  );
}

export default function AuthLayout({ alt, children }: { alt?: AuthAlt; children: React.ReactNode }) {
  return (
    <div data-auth-page className="flex min-h-dvh flex-col bg-surface font-body text-base leading-6 text-primary">
      <header className="flex min-h-16 items-center justify-between px-4 md:px-8 desk:px-12">
        <Link
          href="/"
          aria-label={LOGO_HOME_LABEL}
          className={cn("inline-flex min-h-11 items-center gap-2.5 rounded-control text-primary no-underline", FOCUS)}
        >
          <LogoTile />
          <ThemeWordmark place="auth" />
        </Link>
        {alt ? <AuthAltLine alt={alt} className="hidden md:inline" /> : null}
      </header>
      <div className="grid flex-1 desk:grid-cols-2">
        <main className="mx-auto flex w-full min-w-0 max-w-[440px] flex-col gap-5 px-4 pb-12 pt-6 md:justify-center md:px-0 md:py-[72px]">
          {children}
        </main>
        <SidePanel />
      </div>
    </div>
  );
}
