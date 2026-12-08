import Link from "next/link";
import { cn } from "@/lib/utils";
import { header as codeHeader, type HeaderContent } from "../home.content";
import { MK } from "../mkClasses";
import { CtaLink, LogoMark } from "../parts";
import MarketingMenu from "./MarketingMenu";

/**
 * Global `header` (board 21, with board 13's rule per width):
 * - 1200 and up: the nav, Try the Demo (secondary) and Get Started Free (primary);
 * - 768–1199: Get Started Free only ("room for one button") and the menu button. The nav links are in the menu:
 *   board 12's 768 header shows them only from 1200, because at 768 they wrap (plan 58 §3.1 listed them; deviation);
 * - under 768: the logo and the menu button ("the hero CTAs are the first thing on screen").
 * Each page renders it with its own path, so `aria-current` needs no client code. CMS-01: the page passes the
 * `header` global from `getHomeContent()`; the default is the code content.
 */
export function MarketingHeader({ current, header = codeHeader }: { current: string; header?: HeaderContent }) {
  return (
    <header className="flex min-h-[68px] items-center gap-2 pl-4 pr-2 md:min-h-[84px] md:pl-12 md:pr-10">
      <Link href="/" className={MK.logo}>
        <LogoMark />
      </Link>
      <span className="flex-1" />
      <nav aria-label="Site" className="hidden desk:flex">
        {header.nav.map((link) => (
          <Link
            key={link.url}
            href={link.url}
            aria-current={link.url === current ? "page" : undefined}
            className={cn("inline-flex min-h-11 items-center px-3.5 font-bold text-primary no-underline aria-[current=page]:text-accent-text", MK.focus)}
          >
            {link.label}
          </Link>
        ))}
      </nav>
      <CtaLink cta={header.secondaryCta} variant="secondary" className="ml-1.5 hidden desk:inline-flex" />
      <CtaLink cta={header.primaryCta} variant="primary" className="hidden md:inline-flex" />
      <MarketingMenu
        nav={header.nav}
        primaryCta={header.primaryCta}
        secondaryCta={header.secondaryCta}
        note={header.menuNote}
        current={current}
        className="desk:hidden"
      />
    </header>
  );
}
