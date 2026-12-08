import type { FeatureSplitBlock } from "../home.content";
import { MK } from "../mkClasses";
import { withEm } from "../parts";
import { DayWrapCard } from "./visuals/DayWrapCard";

/** The copy column of a split (`.copy`): overline, h2 (`.ttl`), body. From 768 `reverse` puts it second. */
export function SplitCopy({ eyebrow, heading, headingEm, body, reverse }: { eyebrow: string; heading: string; headingEm: string; body: string; reverse: boolean }) {
  return (
    <div className={`${MK.copy} ${reverse ? "md:order-2" : ""}`}>
      <p className={MK.over}>{eyebrow}</p>
      <h2 className={MK.ttl}>{withEm(heading, headingEm)}</h2>
      <p className={MK.mut}>{body}</p>
    </div>
  );
}

/** Board 21 `featureSplit` (`id="f"`): the day wrap. */
export function FeatureSplit({ block }: { block: FeatureSplitBlock }) {
  return (
    <section id={block.anchor} className={MK.sect}>
      <div className={`${MK.wrap} ${MK.split}`}>
        <SplitCopy {...block} />
        {block.visual === "dayWrap" ? <DayWrapCard /> : null}
      </div>
    </section>
  );
}
