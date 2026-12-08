import type { HeroBlock } from "../home.content";
import { MK } from "../mkClasses";
import { CtaLink, withEm } from "../parts";
import { TodaysWinsPreview } from "./visuals/TodaysWinsPreview";

/** Board 21 `hero`: the page's only h1. `data-mk-hero-ctas` is what the sticky bar watches (board 13). */
export function Hero({ block }: { block: HeroBlock }) {
  return (
    <section>
      <div className={`${MK.wrap} flex flex-col items-start gap-5 pb-10 pt-11 md:items-center md:gap-[26px] md:pb-14 md:pt-[72px] md:text-center`}>
        <p className={MK.over}>{block.eyebrow}</p>
        <h1 className={`${MK.disp} max-w-[12ch]`}>{withEm(block.heading, block.headingEm)}</h1>
        <p className={MK.lede}>{block.body}</p>
        <div className={MK.ctas} data-mk-hero-ctas="">
          <CtaLink cta={block.primaryCta} variant="primary" large />
          <CtaLink cta={block.secondaryCta} variant="secondary" large arrow />
        </div>
        <p className={MK.note}>{block.note}</p>
      </div>
      <div className={MK.wrap}>{block.preview === "todaysWins" ? <TodaysWinsPreview /> : null}</div>
    </section>
  );
}
