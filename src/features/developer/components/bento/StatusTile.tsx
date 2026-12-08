import { bentoCopy } from "../../content/copy";
import type { DeveloperProfile, TileLayout } from "../../types";
import { Short, Tile } from "./BentoGrid";

/** Mint. Not rendered when `availability.open` is false (resolveProfileTiles). The note line is hidden on mobile. */
export function StatusTile({ profile, layout, index }: { profile: DeveloperProfile; layout: TileLayout; index: number }) {
  const { availability } = profile;
  return (
    <Tile span={layout} rows={layout.rows} tone={layout.tone} index={index} className="b-status">
      <span className="b-status-label">
        <span className="b-dot" aria-hidden="true" />
        {bentoCopy.status}
      </span>
      {availability.note && <p className="b-status-note b-wide-only">{availability.note}</p>}
      <p className="b-status-text">
        <Short long={availability.label} short={availability.labelShort} />
      </p>
    </Tile>
  );
}
