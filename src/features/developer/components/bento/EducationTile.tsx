import { bentoCopy } from "../../content/copy";
import type { Education, TileLayout } from "../../types";
import { Short, Tile } from "./BentoGrid";

export function EducationTile({ education, layout, index }: { education: Education; layout: TileLayout; index: number }) {
  return (
    <Tile span={layout} rows={layout.rows} tone={layout.tone} index={index} className="b-edu">
      <span className="b-label">{bentoCopy.education}</span>
      <div>
        <p className="b-edu-degree">{education.degree}</p>
        <p className="b-edu-school">
          <Short long={`${education.school} · ${education.endYear}`} short={education.schoolShort && `${education.schoolShort} · ${education.endYear}`} />
        </p>
      </div>
    </Tile>
  );
}
