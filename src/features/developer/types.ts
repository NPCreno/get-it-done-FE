/**
 * DEV-01c (plan 60): the developer portfolio's content types. Field names follow the Workbench handover §3
 * (board H-Build) so a later Payload model is a data-source swap; the Bento layout types are from HC-Build §3.
 * Plan 60 review decision 2 adds the optional `*Short` fields: the shorter text the mobile board draws.
 * Absent means the long text is used at every width.
 */

export type Status = "published" | "draft";

export type Social = { kind: "github" | "linkedin"; url: string };

export type DeveloperProfile = {
  name: string;
  handle: string;
  role: string;
  headline: string;
  summary: string;
  summaryShort?: string;
  location: string;
  locationShort?: string;
  timezone: string;
  /** `open: false` hides the status tile. `note` is the line under "Status" (hidden on mobile). */
  availability: { open: boolean; label: string; labelShort?: string; note?: string };
  /** Shown as dates only, never as a count of years. */
  workingSince: number;
  email: string;
  socials: Social[];
  /** Absent = no résumé button. */
  resume?: { url: string };
  /** Absent = the monogram. */
  photo?: { src: string; alt: string };
};

export type Experience = {
  id: string;
  title: string;
  company: string;
  type?: "full-time" | "contract" | "internship" | "freelance";
  location?: string;
  /** 'YYYY-MM'; no end = current. */
  start: string;
  end?: string;
  highlights: string[];
  /** No stack = no stack line (Jairosoft's stays out until it is confirmed). */
  stack?: string[];
  order: number;
};

export type MediaImage = {
  src: string;
  alt: string;
  caption?: string;
  width: number;
  height: number;
  /**
   * DEV-02 (plan 63): a 16:10 `screen` or a 9:19.5 `phone`. Absent = the project's `media.kind` (`phones` → phone).
   * A `screen` project may carry phone images too: the case study shows them last, in a phone frame.
   */
  kind?: "screen" | "phone";
  /** Shown on the case study only, never on the profile tile (Stash It's "Add transaction"). */
  caseOnly?: boolean;
};

/** `kind` is how the project shows its media: a 16:10 cover (`screen`) or up to three phones (`phones`). */
export type ProjectMedia = { kind: "screen" | "phones"; images: MediaImage[] };

export type ProjectStackGroup = {
  group: string;
  items: string[];
  note?: string;
  /** `teammate` = work that wasn't the user's: outlined chips (Stash It's API). */
  owner?: "me" | "teammate";
};

export type Project = {
  slug: string;
  fileName: string;
  title: string;
  status: Status;
  featured: boolean;
  order: number;
  context: string;
  role: string;
  /** The profile tile's label, e.g. "Featured project · solo, full stack". */
  label: string;
  labelShort?: string;
  summary: string;
  summaryShort?: string;
  /** The case study header's label; absent = `label`. */
  caseLabel?: string;
  /** The case study header's paragraph; absent = `summary`. */
  lede?: string;
  /** The case study header's chips ("Capstone project", …). */
  facts?: string[];
  frontmatter?: { key: string; value: string }[];
  /** Absent = text-only tiles, never a placeholder box. */
  media?: ProjectMedia;
  /** The stack line on the profile tile. */
  tags: { label: string; primary: boolean }[];
  links?: { live?: string; repoFrontend?: string; repoBackend?: string };
  /** The navy "My role" tile's split: who did what. Absent = no role tile. */
  roles?: { who: string; did: string }[];
  built?: { title: string; body: string }[];
  highlights?: { title: string; body: string }[];
  stack?: ProjectStackGroup[];
  team?: { body: string; evidence?: string };
  nextTime?: string[];
};

export type SkillGroup = "frontend" | "backend" | "database" | "cms" | "testing" | "tools" | "alsoWorkedWith";

export type Skill = {
  name: string;
  /** Mobile wording, e.g. "Tailwind" for "Tailwind CSS". */
  nameShort?: string;
  /** Left out of the mobile list (the mobile board drops it). */
  omitShort?: boolean;
  group: SkillGroup;
  order: number;
};

export type Education = { degree: string; school: string; schoolShort?: string; endYear: number; notes?: string };

export type Learning = { label: string; order: number };

/** Everything the content files hold, before drafts are filtered. */
export type DeveloperContent = {
  profile: DeveloperProfile;
  experiences: Experience[];
  projects: Project[];
  skills: Skill[];
  education: Education[];
  learning: Learning[];
};

/** What the pages read: published projects only, every list in its `order`. */
export type DeveloperData = DeveloperContent;

// ---- Bento layout (HC-Build §3) ----

export type Tone = "white" | "navy" | "peach" | "mint" | "dashed";

export type TileLayout = {
  /** Columns of 12 (desktop, 1024px and up). */
  lg: number;
  /** Columns of 6 (760–1023px). */
  md: number;
  /** Desktop row span, default 1. */
  rows?: number;
  tone?: Tone;
};

export type ProfileTile =
  | { kind: "hero" }
  | { kind: "status" }
  | { kind: "stack"; group: "frontend" }
  | { kind: "project"; slug: string }
  | { kind: "experience" }
  | { kind: "toolbox" }
  | { kind: "education" }
  | { kind: "learning" }
  | { kind: "contact" };

export type LaidOutTile = ProfileTile & { layout: TileLayout };
