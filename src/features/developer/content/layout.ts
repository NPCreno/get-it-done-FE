import type { LaidOutTile } from "../types";

/**
 * HC-Build §3: the profile tiles. Order = placement = tab order at every width (plan 60 review decision 1:
 * no CSS `order`, so under 760px they stack in this order). A tile whose data is missing or a draft is
 * skipped by `resolveProfileTiles`, and the grid closes the gap by itself (no fixed rows).
 */
export const profileLayout: LaidOutTile[] = [
  { kind: "hero", layout: { lg: 7, md: 6, rows: 2 } },
  { kind: "status", layout: { lg: 5, md: 3, tone: "mint" } },
  { kind: "stack", group: "frontend", layout: { lg: 5, md: 3, tone: "peach" } },
  { kind: "project", slug: "get-it-done", layout: { lg: 8, md: 6, rows: 2 } },
  { kind: "experience", layout: { lg: 4, md: 6, rows: 2 } },
  { kind: "toolbox", layout: { lg: 5, md: 3 } },
  { kind: "education", layout: { lg: 3, md: 3 } },
  { kind: "learning", layout: { lg: 4, md: 6, tone: "dashed" } },
  { kind: "project", slug: "stash-it", layout: { lg: 8, md: 6 } },
  { kind: "contact", layout: { lg: 4, md: 6, tone: "navy" } },
];
