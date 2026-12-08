import { bentoCopy } from "../../content/copy";
import type { Learning, Skill, TileLayout } from "../../types";
import { Tile } from "./BentoGrid";
import { Chip, ChipList } from "./Chip";
import { SkillList } from "./SkillList";

/** Dashed. "Learning now" chips, then the "Also worked with …" footnote (its shorter wording under 760px). */
export function LearningTile({ learning, alsoWorkedWith, layout, index }: { learning: Learning[]; alsoWorkedWith: Skill[]; layout: TileLayout; index: number }) {
  return (
    <Tile span={layout} rows={layout.rows} tone={layout.tone} index={index} className="b-learning">
      <span className="b-label">{bentoCopy.learning.label}</span>
      {learning.length > 0 && (
        <ChipList className="b-chips--small">
          {learning.map((l) => (
            <Chip key={l.label}>{l.label}</Chip>
          ))}
        </ChipList>
      )}
      {alsoWorkedWith.length > 0 && (
        <p className="b-foot">
          {bentoCopy.learning.alsoWorkedWith} <SkillList skills={alsoWorkedWith} last=" and " />.
        </p>
      )}
    </Tile>
  );
}
