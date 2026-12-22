import type { ReactNode } from "react";
import type { FooterContent, HeaderContent } from "./home.content";
import { MarketingFooter } from "./globals/MarketingFooter";
import ModeSync from "./globals/ModeSync";
import StickyCtaBar from "./globals/StickyCtaBar";
import WarmUp from "./globals/WarmUp";
import { MK } from "./mkClasses";
import { MK_MODE_SCRIPT } from "./modeScript";

/**
 * RD-6 (plan 58 §1–2): the marketing pages (`/` and `/pricing`) are always Field notes, in the device's light or
 * dark. The wrapper carries its own `data-theme`/`data-mode`, which win inside it over the visitor's theme on
 * <html>; the inline script right after it sets the mode before first paint. Each page renders the header
 * (with its own `aria-current`); the footer, the sticky bar and the client islands are shared here.
 * CMS-01: the layout loads the `header` and `footer` globals and passes them in (this part stays synchronous).
 */
export function MarketingShell({
  header,
  footer,
  nonce,
  children,
}: {
  header: HeaderContent;
  footer: FooterContent;
  /** SEC-10: the request's CSP nonce, so the inline script may run. */
  nonce?: string;
  children?: ReactNode;
}) {
  return (
    // suppressHydrationWarning: the inline script may set data-mode to dark before React hydrates.
    <div data-theme="field" data-mode="light" className={MK.root} suppressHydrationWarning>
      <script nonce={nonce} suppressHydrationWarning dangerouslySetInnerHTML={{ __html: MK_MODE_SCRIPT }} />
      <ModeSync />
      <WarmUp />
      {children}
      <MarketingFooter footer={footer} />
      <StickyCtaBar primaryCta={header.primaryCta} secondaryCta={header.secondaryCta} />
    </div>
  );
}
