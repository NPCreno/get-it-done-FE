import type { DevProject } from "../../payload-types";
import { isStaticSrc } from "../staticSrc";
import type { DeveloperSource } from "../types";
import type { Data } from "./toDocs";
import { MEDIA_SLUGS, type LatestProject } from "./fillMedia";

/**
 * DEV-03 (plan 67 §4): `pnpm cms:portfolio-media` puts the HD portfolio shots into Payload. For each media row of
 * Get It Done and Stash It whose `staticSrc` is one of the code content's shots and that has no upload yet, it
 * uploads that shot's PNG master (once: an existing Media doc with the same filename is reused) and sets the row's
 * `image` to it. The upload then wins over `staticSrc`, which stays as the fallback. Pure apart from `api`.
 */

/** `/developer/get-it-done/cover.webp` → `get-it-done-cover.png`, the master `scripts/capture-portfolio.mjs` writes. */
export function masterFileName(staticSrc: string): string {
  return `${staticSrc.replace(/^\/developer\//, "").replace(/\.[a-z]+$/, "").split("/").join("-")}.png`;
}

/**
 * Whether a stored Media filename is this master's upload. Payload renames an upload to `<name>-1.png`, `-2`, … when
 * the name is taken in the database or in the local `media/` folder (it checks that folder even when the files go
 * to Blob), so those count too.
 */
export function isUploadOf(master: string, stored: string | null | undefined): boolean {
  if (!stored) return false;
  const stem = master.replace(/\.png$/, "");
  return stored === master || (stored.startsWith(`${stem}-`) && /^\d+\.png$/.test(stored.slice(stem.length + 1)));
}

/** One shot of the code content: what its upload is called and the alt text and caption it gets in Media. */
export type PortfolioShot = { slug: string; staticSrc: string; filename: string; alt: string; caption?: string; width: number; height: number };

export function portfolioShots({ content }: DeveloperSource): PortfolioShot[] {
  return MEDIA_SLUGS.flatMap((slug) =>
    (content.projects.find((p) => p.slug === slug)?.media?.images ?? [])
      .filter((img) => isStaticSrc(img.src))
      .map((img) => ({
        slug,
        staticSrc: img.src,
        filename: masterFileName(img.src),
        alt: img.alt,
        ...(img.caption ? { caption: img.caption } : {}),
        width: img.width,
        height: img.height,
      }))
  );
}

type MediaRow = NonNullable<NonNullable<DevProject["media"]>["images"]>[number];
type MediaId = number | string;

export type PortfolioMediaApi = {
  /** The latest version of a project (a newer draft if there is one), `depth: 0`. */
  findLatest: (slug: string) => Promise<LatestProject | undefined>;
  /** An existing Media doc that is this master's upload (`isUploadOf`). */
  findMedia: (filename: string) => Promise<MediaId | undefined>;
  /** Whether the master PNG exists on disk. */
  hasMaster: (filename: string) => boolean;
  /** Uploads the master into Media with the shot's alt text and caption. */
  upload: (shot: PortfolioShot) => Promise<MediaId>;
  /** `draft: true` saves a draft version only; `false` saves and publishes. */
  update: (id: LatestProject["id"], data: Pick<Data<DevProject>, "media">, opts: { draft: boolean }) => Promise<void>;
};

export type PortfolioMediaResult = {
  uploaded: string[];
  reused: string[];
  /** Shots a row needed whose master PNG isn't on disk: the row keeps its `staticSrc`. */
  missing: string[];
  /** Rows given an upload, per project, and whether that project was saved as a draft. */
  linked: { slug: string; rows: number; draft: boolean }[];
  /** Rows that already had an upload (an editor's or an earlier run's): never changed. */
  kept: number;
};

/**
 * Idempotent: a second run finds every row linked and changes nothing, and a Media doc is never uploaded twice. A
 * row that already has an upload is never touched. Draft rule (as `fillPortfolioMedia`): a project whose latest
 * version is published is saved published; one with a newer draft gets the change in that draft only.
 */
export async function attachPortfolioMedia(api: PortfolioMediaApi, source: DeveloperSource): Promise<PortfolioMediaResult> {
  const shots = portfolioShots(source);
  const result: PortfolioMediaResult = { uploaded: [], reused: [], missing: [], linked: [], kept: 0 };
  const ids = new Map<string, MediaId | null>();

  const mediaFor = async (shot: PortfolioShot): Promise<MediaId | undefined> => {
    if (ids.has(shot.filename)) return ids.get(shot.filename) ?? undefined;
    let id = await api.findMedia(shot.filename);
    if (id !== undefined) result.reused.push(shot.filename);
    else if (api.hasMaster(shot.filename)) {
      id = await api.upload(shot);
      result.uploaded.push(shot.filename);
    } else result.missing.push(shot.filename);
    ids.set(shot.filename, id ?? null);
    return id;
  };

  for (const slug of MEDIA_SLUGS) {
    const doc = await api.findLatest(slug);
    const rows: MediaRow[] = doc?.media?.images ?? [];
    if (!doc || !rows.length) continue;
    let linked = 0;
    const next: MediaRow[] = [];
    for (const row of rows) {
      if (row.image !== null && row.image !== undefined) {
        result.kept++;
        next.push(row);
        continue;
      }
      const shot = shots.find((s) => s.slug === slug && s.staticSrc === row.staticSrc);
      const id = shot ? await mediaFor(shot) : undefined;
      if (!shot || id === undefined) {
        next.push(row);
        continue;
      }
      // The upload wins; `staticSrc` stays as the fallback, with the HD file's dimensions.
      next.push({ ...row, image: id as MediaRow["image"], width: shot.width, height: shot.height });
      linked++;
    }
    if (!linked) continue;
    const draft = doc._status !== "published";
    await api.update(doc.id, { media: { ...doc.media, images: next } as Data<DevProject>["media"] }, { draft });
    result.linked.push({ slug, rows: linked, draft });
  }
  return result;
}

/** The script's one summary: counts and file names only. */
export function describePortfolioMedia(r: PortfolioMediaResult): string[] {
  const names = (list: string[]) => (list.length ? `: ${list.join(", ")}` : "");
  const linked = r.linked.map((l) => `${l.slug} ${l.rows}${l.draft ? " (draft)" : ""}`).join(", ");
  return [
    `uploaded ${r.uploaded.length}${names(r.uploaded)}`,
    `reused ${r.reused.length}${names(r.reused)}`,
    ...(r.missing.length ? [`missing master ${r.missing.length}${names(r.missing)}`] : []),
    `linked ${r.linked.reduce((n, l) => n + l.rows, 0)} rows${linked ? ` (${linked})` : ""}; ${r.kept} already had an upload`,
  ];
}
