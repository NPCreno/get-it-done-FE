import { bentoCopy } from "../../content/copy";
import type { Skill, TileLayout } from "../../types";
import { Tile } from "./BentoGrid";
import { SkillList } from "./SkillList";

/** "Also in the toolbox": the non-frontend groups as a `<dl>`. A group with no skills is left out. */
export function ToolboxTile({ skills, layout, index }: { skills: Skill[]; layout: TileLayout; index: number }) {
  const rows = bentoCopy.toolbox.groups.map((g) => ({ ...g, skills: skills.filter((s) => s.group === g.group) })).filter((g) => g.skills.length > 0);
  return (
    <Tile span={layout} rows={layout.rows} tone={layout.tone} index={index} className="b-toolbox">
      <span className="b-label">{bentoCopy.toolbox.label}</span>
      <dl className="b-dl">
        {rows.map((g) => (
          <div key={g.group} className="b-dl-row">
            <dt>{g.label}</dt>
            <dd>
              <SkillList skills={g.skills} />
            </dd>
          </div>
        ))}
      </dl>
    </Tile>
  );
}
