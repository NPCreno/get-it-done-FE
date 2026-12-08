"use client";
import Link from "next/link";
import { useRef, useState } from "react";
import { Sheet } from "@/app/components/ui/overlay";
import { cn } from "@/lib/utils";
import type { Cta } from "../home.content";
import { MK } from "../mkClasses";
import { CtaLink, Icon } from "../parts";

interface MarketingMenuProps {
  nav: Cta[];
  primaryCta: Cta;
  secondaryCta: Cta;
  note: string;
  /** The page on screen, for `aria-current`. */
  current: string;
  className?: string;
}

/**
 * Board 13's menu sheet in Field notes: 320 px from the right over the scrim, a close button, the four links
 * (48 px, bottom border), then Get Started Free, Try the Demo and the note. The kit Sheet is a Radix dialog
 * (focus trap, Esc, focus back to the menu button). It mounts inside the marketing wrapper, so the wrapper's
 * Field notes theme and device mode apply to it.
 */
export default function MarketingMenu({ nav, primaryCta, secondaryCta, note, current, className }: MarketingMenuProps) {
  const [open, setOpen] = useState(false);
  const [container, setContainer] = useState<HTMLElement | null>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  /** A link was followed: don't scroll back up to the menu button when focus returns. */
  const followed = useRef(false);

  const follow = () => {
    followed.current = true;
    setOpen(false);
  };

  return (
    <>
      <button
        ref={buttonRef}
        type="button"
        aria-label="Open menu"
        aria-haspopup="dialog"
        aria-expanded={open}
        onClick={() => {
          setContainer(buttonRef.current?.closest<HTMLElement>(".mk-root") ?? null);
          setOpen(true);
        }}
        className={cn(MK.btn, "w-11 border-transparent px-0 text-primary hover:bg-surface-sunken", className)}
      >
        <Icon name="menu" />
      </button>
      <Sheet
        open={open}
        onOpenChange={setOpen}
        label="Menu"
        header={<span />}
        side="right"
        container={container}
        className="px-4"
        onCloseAutoFocus={(event) => {
          if (!followed.current) return;
          followed.current = false;
          event.preventDefault();
          buttonRef.current?.focus({ preventScroll: true });
        }}
      >
        <nav aria-label="Site" className="flex flex-col">
          {nav.map((link) => (
            <Link
              key={link.url}
              href={link.url}
              onClick={follow}
              aria-current={link.url === current ? "page" : undefined}
              className={cn(
                "flex min-h-12 items-center border-b border-border font-body text-[17px] font-bold leading-6 text-primary no-underline aria-[current=page]:text-accent-text",
                MK.focus
              )}
            >
              {link.label}
            </Link>
          ))}
        </nav>
        <div className="flex-1" />
        <CtaLink cta={primaryCta} variant="primary" large className="w-full" onClick={follow} />
        <CtaLink cta={secondaryCta} variant="secondary" large className="mt-2 w-full" onClick={follow} />
        <p className="mt-2 text-[14px] leading-5 text-secondary">{note}</p>
      </Sheet>
    </>
  );
}
