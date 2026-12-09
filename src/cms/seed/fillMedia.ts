import type { DevProject } from "../../payload-types";
import type { DeveloperSource } from "../types";
import { toMediaDoc, type Data } from "./toDocs";

/**
 * DEV-02 (plan 63 §4): the projects whose screenshots ship as static files. A CMS database seeded before DEV-02
 * has their `media` empty; the fill migration copies it from the code content, once, and never over an editor's.
 */
export const MEDIA_SLUGS = ["get-it-done", "stash-it"] as const;

/** The latest version of a project (a draft if one is newer than the published version). */
export type LatestProject = { id: number | string; _status?: string | null; media?: DevProject["media"] };

export type FillMediaApi = {
  findLatest: (slug: string) => Promise<LatestProject | undefined>;
  /** `draft: true` saves a draft version only; `false` saves and publishes. */
  update: (id: LatestProject["id"], data: Pick<Data<DevProject>, "media">, opts: { draft: boolean }) => Promise<void>;
};

/**
 * Fills `media` on each of `MEDIA_SLUGS` whose latest version has no images, from `source`. Idempotent: a second
 * run finds the images and changes nothing. A project whose latest version is published is saved published (the
 * same content plus the images); one with a newer draft gets the images in that draft only, so an editor's
 * unpublished work is never published by a migration. Returns the slugs it filled.
 */
export async function fillPortfolioMedia(api: FillMediaApi, source: DeveloperSource): Promise<string[]> {
  const filled: string[] = [];
  for (const slug of MEDIA_SLUGS) {
    const media = toMediaDoc(source.content.projects.find((p) => p.slug === slug)?.media);
    if (!media) continue;
    const doc = await api.findLatest(slug);
    if (!doc || doc.media?.images?.length) continue;
    await api.update(doc.id, { media }, { draft: doc._status !== "published" });
    filled.push(slug);
  }
  return filled;
}
