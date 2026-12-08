import type { ReactNode } from "react";
import { header } from "./home.content";
import { MarketingFooter } from "./globals/MarketingFooter";
import ModeSync from "./globals/ModeSync";
import StickyCtaBar from "./globals/StickyCtaBar";
import WarmUp from "./globals/WarmUp";
import { MK } from "./mkClasses";
import { MK_MODE_SCRIPT } from "./modeScript";
import "./marketing.css";

/**
 * RD-6 (plan 58 §1–2): the marketing pages (`/` and `/pricing`) are always Field notes, in the device's light or
 * dark. The wrapper carries its own `data-theme`/`data-mode`, which win inside it over the visitor's theme on
 * <html>; the inline script right after it sets the mode before first paint. Each page renders the header
 * (with its own `aria-current`); the footer, the sticky bar and the client islands are shared here.
 */
export default function MarketingLayout({ children }: { children: ReactNode }) {
  return (
    // suppressHydrationWarning: the inline script may set data-mode to dark before React hydrates.
    <div data-theme="field" data-mode="light" className={MK.root} suppressHydrationWarning>
      <script dangerouslySetInnerHTML={{ __html: MK_MODE_SCRIPT }} />
      <ModeSync />
      <WarmUp />
      {children}
      <MarketingFooter />
      <StickyCtaBar primaryCta={header.primaryCta} secondaryCta={header.secondaryCta} />
    </div>
  );
}
