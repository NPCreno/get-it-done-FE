import type { HabitShowcaseBlock } from "../home.content";
import { MK } from "../mkClasses";
import { SplitCopy } from "./FeatureSplit";
import { MonthCalendarCard } from "./visuals/MonthCalendarCard";

/** Board 21 `habitShowcase`: reversed split, no top padding. */
export function HabitShowcase({ block }: { block: HabitShowcaseBlock }) {
  return (
    <section className={`${MK.sect} !pt-0`}>
      <div className={`${MK.wrap} ${MK.split}`}>
        <SplitCopy {...block} />
        {block.visual === "monthCalendar" ? <MonthCalendarCard stats={block.stats} /> : null}
      </div>
    </section>
  );
}
