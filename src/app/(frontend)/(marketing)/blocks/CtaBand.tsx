import type { CtaBandBlock } from "../home.content";
import { MK } from "../mkClasses";
import { CtaLink, withEm } from "../parts";

/**
 * Board 21 `ctaBand`: the panel. The italic word takes the panel's text colour (`em{color:inherit}`); the
 * primary button is white with ink text, the secondary transparent with a `--mk-panel2` border.
 * `data-mk-cta-band` hides the sticky bar while it is on screen (board 13).
 */
export function CtaBand({ block }: { block: CtaBandBlock }) {
  return (
    <section data-mk-cta-band="">
      <div className={MK.wrap}>
        <div className="flex flex-col items-start gap-5 rounded-[28px] bg-[color:var(--mk-panel)] px-[22px] py-9 text-[color:var(--mk-on-panel)] md:items-center md:rounded-[40px] md:p-20 md:text-center">
          <h2 className={`${MK.disp} max-w-[14ch]`}>{withEm(block.heading, block.headingEm, "italic")}</h2>
          <p className="max-w-[44ch] text-[color:var(--mk-panel2)]">{block.body}</p>
          <div className={MK.ctas}>
            <CtaLink cta={block.primaryCta} variant="primary" large className="bg-[color:var(--mk-panel-btn)] text-[color:var(--mk-panel-btn-ink)] hover:bg-[color:var(--mk-panel-btn)] hover:opacity-90 focus-visible:outline-[color:var(--mk-on-panel)]" />
            <CtaLink cta={block.secondaryCta} variant="secondary" large className="border-[color:var(--mk-panel2)] bg-transparent text-[color:var(--mk-on-panel)] hover:bg-transparent hover:opacity-90 focus-visible:outline-[color:var(--mk-on-panel)]" />
          </div>
        </div>
      </div>
    </section>
  );
}
