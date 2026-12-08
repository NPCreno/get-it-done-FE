import type { StepsBlock } from "../home.content";
import { MK } from "../mkClasses";
import { withEm } from "../parts";

/** Board 21 `steps` (`id="h"`): three steps, 44 px outlined numbers, a row of 3 from 768. */
export function Steps({ block }: { block: StepsBlock }) {
  return (
    <section id={block.anchor} className={`${MK.sect} !pt-0`}>
      <div className={`${MK.wrap} flex flex-col gap-8`}>
        <h2 className={MK.ttl}>{withEm(block.heading, block.headingEm)}</h2>
        <ol className="grid gap-[22px] md:grid-cols-3 md:gap-10">
          {block.items.map((item, i) => (
            <li key={item.title} className="flex items-start gap-4 md:flex-col">
              <span className="grid h-11 w-11 flex-none place-items-center rounded-full border-[1.5px] border-accent-text font-head text-[24px] font-normal leading-none text-accent-text">
                {i + 1}
              </span>
              <div>
                <h3 className="font-body text-[18px] font-extrabold leading-6">{item.title}</h3>
                <p className={MK.mut}>{item.body}</p>
              </div>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}
