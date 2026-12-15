import { CHANGE_TYPES, type ChangeType, type Release, type ReleaseChange, type ReleaseStub } from "./types";

/**
 * UPD-01 (handover §3–§5, §8): the page's rules as pure functions, so they are tested without Next or Payload.
 * Releases are kept newest first everywhere: release date descending, ties broken by version (semver, not string).
 */

export const VERSION_RE = /^\d+\.\d+\.\d+$/;

export const isVersion = (v: unknown): v is string => typeof v === "string" && VERSION_RE.test(v);

export const isChangeType = (v: unknown): v is ChangeType => typeof v === "string" && (CHANGE_TYPES as readonly string[]).includes(v);

/** A change row's link: a `/` site path or an `https://` URL (no `//`, no `javascript:`, no plain http). */
export function isReleaseLinkUrl(v: unknown): boolean {
  if (typeof v !== "string" || !v) return false;
  if (v.startsWith("/")) return !v.startsWith("//") && !v.includes("\\");
  try {
    return new URL(v).protocol === "https:";
  } catch {
    return false;
  }
}

/** `?type=` → a change type, or undefined for All (anything unknown counts as All). */
export function parseTypeParam(v: unknown): ChangeType | undefined {
  const first = Array.isArray(v) ? v[0] : v;
  return isChangeType(first) ? first : undefined;
}

/** Semver compare of `x.y.z` strings: negative when a < b. */
export function compareVersions(a: string, b: string): number {
  const pa = a.split(".").map(Number);
  const pb = b.split(".").map(Number);
  for (let i = 0; i < 3; i++) {
    const d = (pa[i] ?? 0) - (pb[i] ?? 0);
    if (d) return d;
  }
  return 0;
}

/** Sort order, newest first: release date descending, then version descending. */
export const newestFirst = (a: ReleaseStub, b: ReleaseStub): number =>
  a.releaseDate === b.releaseDate ? compareVersions(b.version, a.version) : a.releaseDate < b.releaseDate ? 1 : -1;

/** Newest first. Returns a new array. */
export function sortReleases<T extends ReleaseStub>(releases: T[]): T[] {
  return [...releases].sort(newestFirst);
}

export type ChangeGroup = { type: ChangeType; changes: ReleaseChange[] };

/** Changes grouped by type in the fixed order New, Improved, Fixed, Security, Removed; editor order kept inside a group. */
export function groupChanges(changes: ReleaseChange[]): ChangeGroup[] {
  return CHANGE_TYPES.map((type) => ({ type, changes: changes.filter((c) => c.type === type) })).filter((g) => g.changes.length);
}

/** A change row opens (a `<details>`) only when it has something more to show. */
export const isExpandable = (c: ReleaseChange) => Boolean(c.details || c.image || c.link);

/** The types present in the data, in the fixed order: only these get a filter chip. */
export function presentTypes(releases: Release[]): ChangeType[] {
  const seen = new Set(releases.flatMap((r) => r.changes.map((c) => c.type)));
  return CHANGE_TYPES.filter((t) => seen.has(t));
}

/** With a type: only releases that have a row of that type, each showing only those rows. Without: unchanged. */
export function filterReleases(releases: Release[], type: ChangeType | undefined): Release[] {
  if (!type) return releases;
  return releases.flatMap((r) => {
    const changes = r.changes.filter((c) => c.type === type);
    return changes.length ? [{ ...r, changes }] : [];
  });
}

export const stubsOf = (releases: Release[]): ReleaseStub[] => releases.map(({ version, releaseDate }) => ({ version, releaseDate }));

export type InitialView = { releases: Release[]; hasMore: boolean };

/**
 * What the server renders first (`releases` already filtered and newest first): the newest `initialCount`, or, on
 * `/updates/[version]`, every release from the newest down to that version (and never fewer than `initialCount`).
 * A focus version that the filter hides still sets the depth: everything released on or after it.
 */
export function initialView(releases: Release[], all: ReleaseStub[], { initialCount, focusVersion }: { initialCount: number; focusVersion?: string }): InitialView {
  let count = initialCount;
  if (focusVersion) {
    const idx = releases.findIndex((r) => r.version === focusVersion);
    if (idx >= 0) count = Math.max(count, idx + 1);
    else {
      const focus = all.find((r) => r.version === focusVersion);
      if (focus) count = Math.max(count, releases.filter((r) => newestFirst(r, focus) < 0).length);
    }
  }
  return { releases: releases.slice(0, count), hasMore: releases.length > count };
}

export const DAY_RE = /^\d{4}-\d{2}-\d{2}$/;

/**
 * "Show older": the next `step` releases that sort after `after` (already filtered, newest first). The cursor is a
 * position (release date, then version), not a lookup, so paging carries on when the cursor release itself has been
 * unpublished or filtered out since the page loaded.
 */
export function olderThan(releases: Release[], after: ReleaseStub, step: number): InitialView {
  const rest = releases.filter((r) => newestFirst(r, after) > 0);
  return { releases: rest.slice(0, step), hasMore: rest.length > step };
}

/** `/updates/1.8.0`, keeping `?type=`. */
export function updatesPath(version?: string, type?: ChangeType): string {
  const path = version ? `/updates/${version}` : "/updates";
  return type ? `${path}?type=${type}` : path;
}

/** The article's DOM id: `v1.8.0`. */
export const releaseId = (version: string) => `v${version}`;

/** "Dec 13, 2026" from `YYYY-MM-DD`, read as a calendar day (no time zone shift). */
export function formatReleaseDate(day: string): string {
  const [y, m, d] = day.split("-").map(Number);
  if (!y || !m || !d) return day;
  const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  return `${MONTHS[m - 1]} ${d}, ${y}`;
}

/** The release page's description: the summary, else the first change line. */
export const releaseDescription = (r: Release) => r.summary ?? r.changes[0]?.text ?? r.headline;
