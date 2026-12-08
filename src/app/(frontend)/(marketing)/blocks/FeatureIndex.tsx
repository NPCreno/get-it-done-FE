import type { FeatureIndexBlock } from "../home.content";
import { MK } from "../mkClasses";
import { withEm } from "../parts";

/** Board 21 `featureIndex`: numbered rows 01–05, a 64 / 280 / 1fr grid from 768. */
export function FeatureIndex({ block }: { block: FeatureIndexBlock }) {
  return (
    <section className={`${MK.sect} !pt-0`}>
      <div className={`${MK.wrap} flex flex-col gap-7`}>
        <h2 className={`${MK.ttl} max-w-[20ch]`}>{withEm(block.heading, block.headingEm)}</h2>
        <ol>
          {block.items.map((item, i) => (
            <li key={item.title} className="grid gap-x-6 gap-y-1 border-t border-border py-[18px] last:border-b md:grid-cols-[64px_280px_minmax(0,1fr)]">
              <span className="font-head text-[28px] font-normal leading-none text-accent-text">{String(i + 1).padStart(2, "0")}</span>
              <h3 className="font-body text-[17px] font-extrabold leading-6">{item.title}</h3>
              <p className={MK.mut}>{item.body}</p>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}
