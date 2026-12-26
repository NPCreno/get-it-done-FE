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

/** DEV-06: the v1.9.x case-study screenshots added after the CMS was seeded. */
export const CASE_STUDY_SHOTS = [
  "/developer/get-it-done/boards.webp",
  "/developer/get-it-done/repeating.webp",
  "/developer/get-it-done/bulletin.webp",
  "/developer/get-it-done/updates.webp",
] as const;

type MediaRow = NonNullable<NonNullable<DevProject["media"]>["images"]>[number];

/**
 * DEV-06 (DEV-07 migration): adds each of `CASE_STUDY_SHOTS` that Get It Done's latest CMS version lacks, as a
 * `staticSrc` row placed after the row that comes before it in the code content (else at the end). Every existing
 * row is kept as it is (an editor's upload, alt or order), and nothing is removed. Empty media is
 * `fillPortfolioMedia`'s job, so it is skipped here. Published stays published; a newer draft gets the rows as a
 * draft only. Idempotent. Returns the added `staticSrc`s.
 */
export async function addCaseStudyShots(api: FillMediaApi, source: DeveloperSource): Promise<string[]> {
  const code = toMediaDoc(source.content.projects.find((p) => p.slug === "get-it-done")?.media);
  const doc = await api.findLatest("get-it-done");
  const rows: MediaRow[] = [...(doc?.media?.images ?? [])];
  if (!code?.images || !doc || !rows.length) return [];
  const has = (src: string | null | undefined) => rows.some((r) => r.staticSrc === src);
  const added: string[] = [];
  code.images.forEach((img, i) => {
    if (!img.staticSrc || !(CASE_STUDY_SHOTS as readonly string[]).includes(img.staticSrc) || has(img.staticSrc)) return;
    const before = code.images!.slice(0, i).reverse().find((b) => has(b.staticSrc));
    const at = before ? rows.findIndex((r) => r.staticSrc === before.staticSrc) + 1 : rows.length;
    rows.splice(at, 0, { ...img });
    added.push(img.staticSrc);
  });
  if (!added.length) return [];
  await api.update(doc.id, { media: { kind: doc.media?.kind ?? code.kind, images: rows } }, { draft: doc._status !== "published" });
  return added;
}
