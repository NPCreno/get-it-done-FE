import type { Release as ReleaseDoc } from "../../payload-types";
import type { Release } from "../../features/updates/types";
import type { Data } from "./toDocs";

/**
 * UPD-01: the code release history → Payload document data, for the `seed_releases` migration. The inverse of
 * `toRelease` (pinned by a round-trip test). The code content has no images, so no media is linked. The day is
 * stored at noon UTC, which every editor's day picker shows as that same day.
 */
export function toReleaseDoc(r: Release): Data<ReleaseDoc> {
  return {
    version: r.version,
    releaseDate: `${r.releaseDate}T12:00:00.000Z`,
    releaseType: r.releaseType,
    headline: r.headline,
    summary: r.summary ?? null,
    highlights: r.highlights?.map((h) => ({ title: h.title, text: h.text })) ?? [],
    changes: r.changes.map((c) => ({
      type: c.type,
      area: c.area,
      side: c.side ?? null,
      text: c.text,
      details: c.details ?? null,
      ...(c.link ? { link: { url: c.link.url, label: c.link.label } } : {}),
    })),
    knownIssues: r.knownIssues?.map((text) => ({ text })) ?? [],
    _status: "published",
  };
}

export const UPDATES_LINK = { label: "Updates", url: "/updates" } as const;

/** A header nav with "Updates" after Pricing (at the end without Pricing); unchanged when it already links `/updates`. */
export function withUpdatesLink<T extends { label: string; url: string }>(nav: T[]): (T | typeof UPDATES_LINK)[] {
  if (nav.some((l) => l.url === UPDATES_LINK.url)) return nav;
  const at = nav.findIndex((l) => l.url === "/pricing");
  const out: (T | typeof UPDATES_LINK)[] = [...nav];
  out.splice(at >= 0 ? at + 1 : nav.length, 0, { ...UPDATES_LINK });
  return out;
}
