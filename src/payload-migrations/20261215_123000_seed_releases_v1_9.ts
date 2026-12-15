import type { MigrateUpArgs } from "@payloadcms/db-postgres";
import { CODE_RELEASES } from "../features/updates/content/releases";
import { toReleaseDoc } from "../cms/seed/releaseDocs";

/**
 * UPD-01: adds the v1.9.0 and v1.9.1 releases from the code content to the CMS, published. Idempotent like
 * `seed_releases`: a version that already exists (draft or published) is left alone, so an editor's work is never
 * overwritten.
 */
const context = { disableRevalidate: true };
const VERSIONS = new Set(["1.9.0", "1.9.1"]);

export async function up({ payload, req }: MigrateUpArgs): Promise<void> {
  const base = { req, overrideAccess: true, context } as const;
  for (const release of CODE_RELEASES.filter((r) => VERSIONS.has(r.version))) {
    const found = await payload.find({ collection: "releases", where: { version: { equals: release.version } }, limit: 1, draft: true, depth: 0, ...base });
    if (found.totalDocs) continue;
    await payload.create({ collection: "releases", data: toReleaseDoc(release), ...base });
  }
}

/** Content is data an editor may have changed since: going down leaves it in place. */
export async function down(): Promise<void> {}
