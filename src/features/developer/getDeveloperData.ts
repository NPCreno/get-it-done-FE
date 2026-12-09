import { education } from "./content/education";
import { experiences } from "./content/experiences";
import { learning } from "./content/learning";
import { profile } from "./content/profile";
import { projects } from "./content/projects";
import { skills } from "./content/skills";
import type { DeveloperContent, DeveloperData, LaidOutTile, MediaImage, Project, Skill, SkillGroup } from "./types";

/** The code-first content (plan 60 decision 1). Payload (Phase 7) replaces only this source. */
export const developerContent: DeveloperContent = { profile, experiences, projects, skills, education, learning };

const byOrder = <T extends { order: number }>(list: T[]) => [...list].sort((a, b) => a.order - b.order);

/** The content the pages read: drafts removed, every list in its `order`. Pure; pass made-up content in tests. */
export function getDeveloperData(source: DeveloperContent = developerContent): DeveloperData {
  return {
    profile: source.profile,
    experiences: byOrder(source.experiences),
    projects: byOrder(source.projects.filter((p) => p.status === "published")),
    skills: byOrder(source.skills),
    education: [...source.education],
    learning: byOrder(source.learning),
  };
}

export function skillsIn(data: DeveloperData, group: SkillGroup): Skill[] {
  return data.skills.filter((s) => s.group === group);
}

export const TOOLBOX_GROUPS: SkillGroup[] = ["backend", "database", "cms", "testing", "tools"];

export function findProject(data: DeveloperData, slug: string): Project | undefined {
  return data.projects.find((p) => p.slug === slug);
}

/** Slugs for `generateStaticParams` and the sitemap: published projects only. */
export function publishedProjectSlugs(data: DeveloperData = getDeveloperData()): string[] {
  return data.projects.map((p) => p.slug);
}

export const projectPath = (slug: string) => `/developer/projects/${slug}`;

/** Whether a profile tile has data to show (HC-Build §3: a tile whose data is missing or a draft is skipped). */
export function hasTileData(tile: LaidOutTile, data: DeveloperData): boolean {
  switch (tile.kind) {
    case "hero":
      return Boolean(data.profile.name);
    case "status":
      return data.profile.availability.open && Boolean(data.profile.availability.label);
    case "stack":
      return skillsIn(data, tile.group).length > 0;
    case "project":
      return findProject(data, tile.slug) !== undefined;
    case "experience":
      return data.experiences.length > 0;
    case "toolbox":
      return TOOLBOX_GROUPS.some((g) => skillsIn(data, g).length > 0);
    case "education":
      return data.education.length > 0;
    case "learning":
      return data.learning.length > 0 || skillsIn(data, "alsoWorkedWith").length > 0;
    case "contact":
      return Boolean(data.profile.email);
  }
}

/** The tiles to render, in layout order (= placement = tab order), without the ones that have nothing to show. */
export function resolveProfileTiles(layout: LaidOutTile[], data: DeveloperData): LaidOutTile[] {
  return layout.filter((tile) => hasTileData(tile, data));
}

/** A case study has its own body when it has more than the profile tile's data; only then does the tile link to it. */
export function hasCaseStudyBody(p: Project): boolean {
  return Boolean(p.roles?.length || p.built?.length || p.highlights?.length || p.team || p.nextTime?.length || p.media);
}

// ---- Media (DEV-02, plan 63) ----

const imageKind = (p: Project, img: MediaImage): "screen" | "phone" => img.kind ?? (p.media?.kind === "phones" ? "phone" : "screen");

/** The project's 16:10 screens, in order. A `phones` project has none. */
export function screenImages(p: Project): MediaImage[] {
  if (p.media?.kind !== "screen") return [];
  return p.media.images.filter((img) => imageKind(p, img) === "screen");
}

/** The project's phone images, in order: all of a `phones` project's, or a `screen` project's phone shots. */
export function phoneImages(p: Project): MediaImage[] {
  return (p.media?.images ?? []).filter((img) => imageKind(p, img) === "phone");
}

/** The profile tile's media: the first screen for a `screen` project, up to three phones for a `phones` one. */
export function tileMedia(p: Project): { screen?: MediaImage; phones: MediaImage[] } {
  if (p.media?.kind === "screen") return { screen: screenImages(p).find((img) => !img.caseOnly), phones: [] };
  if (p.media?.kind === "phones") return { phones: phoneImages(p).filter((img) => !img.caseOnly).slice(0, 3) };
  return { phones: [] };
}

/** "a, b, c and d". */
export function listAnd(items: string[]): string {
  if (items.length <= 1) return items.join("");
  return `${items.slice(0, -1).join(", ")} and ${items[items.length - 1]}`;
}

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

/** 'YYYY-MM' → "Aug 2025". */
export function formatMonth(ym: string): string {
  const [y, m] = ym.split("-").map(Number);
  return `${MONTHS[m - 1]} ${y}`;
}

/** "Aug 2025 to now · Remote", "Jun 2024 to Aug 2025". Dates only, never a count of years. */
export function formatRange(start: string, end: string | undefined, now: string, location?: string): string {
  const range = `${formatMonth(start)} to ${end ? formatMonth(end) : now}`;
  return location ? `${range} · ${location}` : range;
}

/** Initials for the monogram: "Laurence Divinagracia" → "LD". */
export function initials(name: string): string {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .map((w) => w[0]!.toUpperCase())
    .slice(0, 2)
    .join("");
}

// ---- Case study layout ----

export type CaseTileKind = "header" | "role" | "screens" | "built" | "highlights" | "stack" | "team" | "nextTime" | "sibling" | "contact";

/** Board "Bento · project case study": its rows and spans (12 columns; md = 6 columns). */
export const CASE_ROWS: { kind: CaseTileKind; lg: number; md: number }[][] = [
  [
    { kind: "header", lg: 8, md: 6 },
    { kind: "role", lg: 4, md: 6 },
  ],
  [{ kind: "screens", lg: 12, md: 6 }],
  [
    { kind: "built", lg: 7, md: 6 },
    { kind: "highlights", lg: 5, md: 6 },
  ],
  [
    { kind: "stack", lg: 5, md: 6 },
    { kind: "team", lg: 4, md: 3 },
    { kind: "nextTime", lg: 3, md: 3 },
  ],
  [
    { kind: "sibling", lg: 6, md: 3 },
    { kind: "contact", lg: 6, md: 3 },
  ],
];

/**
 * Spans that leave no hole: tiles wrap as the grid would place them, and the last tile on each line takes the
 * columns left over. `[8]` → `[12]`; `[5, 4, 3]` stays; `[6, 3, 3]` in 6 columns stays (two lines).
 */
export function fillRow(spans: number[], cols: number): number[] {
  const out = spans.map((s) => Math.min(Math.max(1, s), cols));
  let used = 0;
  for (let i = 0; i < out.length; i++) {
    if (used + out[i] > cols) {
      out[i - 1] += cols - used;
      used = 0;
    }
    used += out[i];
  }
  if (out.length) out[out.length - 1] += cols - used;
  return out;
}

/** The other published project for the bottom row: the previous one, else the next. */
export function siblingOf(data: DeveloperData, slug: string): { project: Project; direction: "previous" | "next" } | undefined {
  const i = data.projects.findIndex((p) => p.slug === slug);
  if (i < 0) return undefined;
  if (i > 0) return { project: data.projects[i - 1], direction: "previous" };
  if (i + 1 < data.projects.length) return { project: data.projects[i + 1], direction: "next" };
  return undefined;
}

function caseTilePresent(kind: CaseTileKind, p: Project, data: DeveloperData): boolean {
  switch (kind) {
    case "header":
    case "contact":
      return true;
    case "role":
      return Boolean(p.roles?.length);
    case "screens":
      return screenImages(p).length > 0 || phoneImages(p).length > 0;
    case "built":
      return Boolean(p.built?.length);
    case "highlights":
      return Boolean(p.highlights?.length);
    case "stack":
      return Boolean(p.stack?.some((g) => g.items.length > 0));
    case "team":
      return Boolean(p.team);
    case "nextTime":
      return Boolean(p.nextTime?.length);
    case "sibling":
      return siblingOf(data, p.slug) !== undefined;
  }
}

/** The case study's tiles in board order, each with spans that leave no hole once absent tiles are dropped. */
export function caseStudyTiles(p: Project, data: DeveloperData): { kind: CaseTileKind; lg: number; md: number }[] {
  return CASE_ROWS.flatMap((row) => {
    const present = row.filter((t) => caseTilePresent(t.kind, p, data));
    const lg = fillRow(present.map((t) => t.lg), 12);
    const md = fillRow(present.map((t) => t.md), 6);
    return present.map((t, i) => ({ kind: t.kind, lg: lg[i], md: md[i] }));
  });
}
