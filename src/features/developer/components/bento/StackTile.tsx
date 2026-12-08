import { bentoCopy } from "../../content/copy";
import type { Skill, TileLayout } from "../../types";
import { Short, Tile } from "./BentoGrid";
import { Chip, ChipList } from "./Chip";

/** Peach, the frontend skills as big white pills. No levels, bars or percentages. */
export function StackTile({ skills, layout, index }: { skills: Skill[]; layout: TileLayout; index: number }) {
  return (
    <Tile span={layout} rows={layout.rows} tone={layout.tone} index={index} className="b-stack">
      <span className="b-label b-label--ink">{bentoCopy.stack.frontend}</span>
      <ChipList className="b-chips--stack">
        {skills.map((s) => (
          <Chip key={s.name} tone="stack">
            <Short long={s.name} short={s.nameShort} />
          </Chip>
        ))}
      </ChipList>
    </Tile>
  );
}
