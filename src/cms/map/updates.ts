import type { Media, Release as ReleaseDoc, UpdatesPage } from "../../payload-types";
import { CODE_UPDATES_SETTINGS } from "../../features/updates/content/releases";
import { isReleaseLinkUrl, isVersion, sortReleases } from "../../features/updates/select";
import type { Release, ReleaseChange, ReleaseImage, UpdatesSettings } from "../../features/updates/types";
import { mediaSrc } from "./developer";

/**
 * UPD-01: Payload's `releases` documents and `updates-page` global → the types the `/updates` components read.
 * Pure. Absent optional fields stay absent (no empty strings, no empty lists), so an empty field renders nothing.
 */

type Nullable<T> = T | null | undefined;
const opt = (v: Nullable<string>) => (v && v.trim() ? v : undefined);
const nonEmpty = <T>(list: T[]) => (list.length ? list : undefined);

/**
 * The time zone a release day is read in. The admin's day picker stores a time on that day in the editor's own zone
 * (the seed stores noon UTC); reading it back in the owner's zone (Asia/Manila, UTC+8) gives the same calendar day
 * for any editor from UTC−11 to UTC+13.
 */
export const RELEASE_TIME_ZONE = "Asia/Manila";

/** A stored release date (ISO timestamp, or already `YYYY-MM-DD`) → `YYYY-MM-DD`. */
export function toReleaseDay(value: Nullable<string>): string | undefined {
  if (!value) return undefined;
  if (/^\d{4}-\d{2}-\d{2}$/.test(value)) return value;
  const t = new Date(value);
  if (Number.isNaN(t.getTime())) return undefined;
  // en-CA formats as YYYY-MM-DD.
  return new Intl.DateTimeFormat("en-CA", { timeZone: RELEASE_TIME_ZONE, year: "numeric", month: "2-digit", day: "2-digit" }).format(t);
}

/** A media doc → an image `next/image` can render. No alt text, size or URL: nothing (never an unlabelled image). */
export function toReleaseImage(m: Nullable<number | Media>): ReleaseImage | undefined {
  if (!m || typeof m !== "object") return undefined;
  const src = mediaSrc(m.url, m.filename);
  if (!src || !m.width || !m.height || !m.alt) return undefined;
  return { src, alt: m.alt, width: m.width, height: m.height };
}

type ChangeDoc = ReleaseDoc["changes"][number];

export function toReleaseChange(c: ChangeDoc): ReleaseChange | undefined {
  const text = opt(c.text);
  if (!text || !c.type || !c.area) return undefined;
  const details = opt(c.details);
  const image = toReleaseImage(c.image);
  const url = c.link?.url;
  const link = url && isReleaseLinkUrl(url) ? { url, label: opt(c.link?.label) ?? "Learn more" } : undefined;
  return {
    type: c.type,
    area: c.area,
    ...(c.side ? { side: c.side } : {}),
    text,
    ...(details ? { details } : {}),
    ...(image ? { image } : {}),
    ...(link ? { link } : {}),
  };
}

/** A document → `Release`, or undefined when it can't be rendered (bad version, no day, no change rows). */
export function toRelease(doc: ReleaseDoc): Release | undefined {
  const releaseDate = toReleaseDay(doc.releaseDate);
  const changes = (doc.changes ?? []).map(toReleaseChange).filter((c): c is ReleaseChange => Boolean(c));
  if (!isVersion(doc.version) || !releaseDate || !opt(doc.headline) || !changes.length) return undefined;
  const summary = opt(doc.summary);
  const cover = toReleaseImage(doc.cover);
  const highlights = nonEmpty(
    (doc.highlights ?? []).flatMap((h) => {
      const title = opt(h.title);
      const text = opt(h.text);
      if (!title || !text) return [];
      const image = toReleaseImage(h.image);
      return [{ title, text, ...(image ? { image } : {}) }];
    })
  );
  const knownIssues = nonEmpty((doc.knownIssues ?? []).map((k) => opt(k.text)).filter((t): t is string => Boolean(t)));
  return {
    version: doc.version,
    releaseDate,
    releaseType: doc.releaseType ?? "minor",
    headline: doc.headline,
    ...(summary ? { summary } : {}),
    ...(cover ? { cover } : {}),
    ...(highlights ? { highlights } : {}),
    changes,
    ...(knownIssues ? { knownIssues } : {}),
    ...(doc.updatedAt ? { updatedAt: doc.updatedAt } : {}),
  };
}

/** Every renderable document, newest first (date, then semver: never a string sort). */
export function toReleases(docs: ReleaseDoc[]): Release[] {
  return sortReleases(docs.map(toRelease).filter((r): r is Release => Boolean(r)));
}

const count = (v: Nullable<number>, fallback: number) => (typeof v === "number" && v >= 1 && v <= 20 ? Math.round(v) : fallback);

/** The global → settings. An empty field falls back to the code default; an empty SEO group is absent. */
export function toUpdatesSettings(doc: Nullable<Partial<UpdatesPage>>): UpdatesSettings {
  const d = CODE_UPDATES_SETTINGS;
  const seoTitle = opt(doc?.seo?.title);
  const seoDescription = opt(doc?.seo?.description);
  return {
    title: opt(doc?.title) ?? d.title,
    intro: opt(doc?.intro) ?? d.intro,
    showTypeFilter: typeof doc?.showTypeFilter === "boolean" ? doc.showTypeFilter : d.showTypeFilter,
    initialCount: count(doc?.initialCount, d.initialCount),
    olderStep: count(doc?.olderStep, d.olderStep),
    ...(seoTitle || seoDescription ? { seo: { ...(seoTitle ? { title: seoTitle } : {}), ...(seoDescription ? { description: seoDescription } : {}) } } : {}),
  };
}
