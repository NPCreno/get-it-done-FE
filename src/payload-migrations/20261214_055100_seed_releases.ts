import type { MigrateUpArgs } from "@payloadcms/db-postgres";
import { CODE_RELEASES } from "../features/updates/content/releases";
import { toReleaseDoc } from "../cms/seed/releaseDocs";

/**
 * UPD-01: copies the code release history (v1.0.0 to v1.8.0) into the CMS once, published, so `/updates` looks the
 * same with the CMS on as off. Idempotent: a version that already exists (draft or published) is left alone, so an
 * editor's work is never overwritten. No revalidation runs (`disableRevalidate`): nothing is cached from the CMS yet.
 */
const context = { disableRevalidate: true };

export async function up({ payload, req }: MigrateUpArgs): Promise<void> {
  const base = { req, overrideAccess: true, context } as const;
  for (const release of CODE_RELEASES) {
    const found = await payload.find({ collection: "releases", where: { version: { equals: release.version } }, limit: 1, draft: true, depth: 0, ...base });
    if (found.totalDocs) continue;
    await payload.create({ collection: "releases", data: toReleaseDoc(release), ...base });
  }
}

/** Content is data an editor may have changed since: going down leaves it in place (the schema migration drops it). */
export async function down(): Promise<void> {}
