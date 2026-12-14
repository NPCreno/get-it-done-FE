/**
 * UPD-01 (handover "Updates page", direction A "Ledger"): the release history behind `/updates`. These are the
 * shapes the components read. The CMS (`releases` collection, `updates-page` global) maps onto them in
 * `src/cms/map/updates.ts`, and `content/releases.ts` is the code content and the fallback when the CMS is off.
 */

export const RELEASE_TYPES = ["major", "minor", "patch", "hotfix"] as const;
export type ReleaseType = (typeof RELEASE_TYPES)[number];

/** Fixed display order of the change groups inside a release. */
export const CHANGE_TYPES = ["new", "improved", "fixed", "security", "removed"] as const;
export type ChangeType = (typeof CHANGE_TYPES)[number];

export const CHANGE_AREAS = ["tasks", "projects", "today", "my-month", "chat", "account", "settings", "homepage", "other"] as const;
export type ChangeArea = (typeof CHANGE_AREAS)[number];

export const CHANGE_SIDES = ["app", "server", "both"] as const;
export type ChangeSide = (typeof CHANGE_SIDES)[number];

/** An image the page can render with `next/image`: an upload with its alt text and size. */
export type ReleaseImage = { src: string; alt: string; width: number; height: number };

export type ReleaseChange = {
  type: ChangeType;
  area: ChangeArea;
  side?: ChangeSide;
  /** One line, max 160. */
  text: string;
  /** Plain text, line breaks kept. */
  details?: string;
  image?: ReleaseImage;
  link?: { url: string; label: string };
};

export type ReleaseHighlight = { title: string; text: string; image?: ReleaseImage };

export type Release = {
  /** `x.y.z`, unique. Becomes `/updates/x.y.z`. */
  version: string;
  /** `YYYY-MM-DD` (a day, no time). */
  releaseDate: string;
  releaseType: ReleaseType;
  headline: string;
  summary?: string;
  cover?: ReleaseImage;
  highlights?: ReleaseHighlight[];
  changes: ReleaseChange[];
  knownIssues?: string[];
  /** ISO time of the last edit (the sitemap's `lastModified`). Absent for the code content. */
  updatedAt?: string;
};

/** The rail's light list: every published version. */
export type ReleaseStub = Pick<Release, "version" | "releaseDate">;

/** The `updates-page` global: what can change on the page without code. */
export type UpdatesSettings = {
  title: string;
  intro: string;
  showTypeFilter: boolean;
  initialCount: number;
  olderStep: number;
  seo?: { title?: string; description?: string };
};

/** What the page loader returns: the settings and every published release, newest first. */
export type UpdatesContent = { settings: UpdatesSettings; releases: Release[] };
