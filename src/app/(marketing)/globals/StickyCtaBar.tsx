"use client";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { cn } from "@/lib/utils";
import type { Cta } from "../home.content";
import { CtaLink } from "../parts";
import { hasStickyBar, stickyVisible } from "./stickyVisible";

/** 76 px including the safe area: 12 px on top, the 44 px buttons, at least 16 px below (board 13). */
const BAR_HEIGHT = "h-[calc(60px_+_max(16px,env(safe-area-inset-bottom)))]";

/**
 * Board 13's sticky CTA bar, under 768 only and only on the homepage: Get Started Free (3/5) and Try the Demo
 * (2/5). It shows once the hero's CTAs have scrolled away and hides while the ctaBand is on screen. It slides in
 * over 200 ms; with reduced motion it just appears. The spacer gives the page matching bottom padding, so the
 * footer is never covered.
 */
export default function StickyCtaBar({ primaryCta, secondaryCta }: { primaryCta: Cta; secondaryCta: Cta }) {
  const pathname = usePathname();
  const enabled = hasStickyBar(pathname);
  const [seen, setSeen] = useState({ hero: true, band: false });

  useEffect(() => {
    setSeen({ hero: true, band: false });
    if (!enabled || typeof IntersectionObserver === "undefined") return;
    const hero = document.querySelector("[data-mk-hero-ctas]");
    const band = document.querySelector("[data-mk-cta-band]");
    if (!hero) return;
    const io = new IntersectionObserver((entries) => {
      setSeen((prev) => {
        const next = { ...prev };
        for (const e of entries) {
          if (e.target === hero) next.hero = e.isIntersecting;
          else if (e.target === band) next.band = e.isIntersecting;
        }
        return next;
      });
    });
    io.observe(hero);
    if (band) io.observe(band);
    return () => io.disconnect();
  }, [enabled, pathname]);

  if (!enabled) return null;
  const show = stickyVisible({ heroCtasVisible: seen.hero, ctaBandVisible: seen.band });
  return (
    <>
      <div aria-hidden="true" className={cn(BAR_HEIGHT, "md:hidden")} />
      <div
        inert={!show}
        aria-hidden={!show}
        data-visible={show ? "true" : "false"}
        className={cn(
          BAR_HEIGHT,
          "fixed inset-x-0 bottom-0 z-40 flex gap-2 border-t border-border bg-surface-raised px-4 pb-[max(16px,env(safe-area-inset-bottom))] pt-3 shadow-raised md:hidden",
          "[transition-property:transform,visibility] [transition-duration:200ms] [transition-timing-function:ease-out] motion-reduce:[transition-duration:0ms]",
          show ? "visible translate-y-0" : "invisible translate-y-full"
        )}
      >
        <CtaLink cta={primaryCta} variant="primary" className="flex-[3]" />
        <CtaLink cta={secondaryCta} variant="secondary" className="flex-[2]" />
      </div>
    </>
  );
}
