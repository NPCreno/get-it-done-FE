import type { MigrateUpArgs } from "@payloadcms/db-postgres";
import { withUpdatesLink } from "../cms/seed/releaseDocs";

/**
 * UPD-01 (handover §2): "Updates" in the public header nav, right after Pricing. The `header` global is CMS content,
 * so the code change alone would not show it. Idempotent: a nav that already links `/updates` is left alone, and an
 * editor can rename, move or remove the link in `/admin` afterwards.
 */
const context = { disableRevalidate: true };

export async function up({ payload, req }: MigrateUpArgs): Promise<void> {
  const base = { req, overrideAccess: true, context } as const;
  const header = await payload.findGlobal({ slug: "header", depth: 0, ...base });
  if (!header.nav?.length) return; // not seeded yet: the seed copies the code header, which already has the link
  const nav = withUpdatesLink(header.nav.map(({ label, url }) => ({ label, url })));
  if (nav.length === header.nav.length) return;
  await payload.updateGlobal({ slug: "header", data: { nav }, ...base });
}

/** The nav is content an editor may have changed since: going down leaves it in place. */
export async function down(): Promise<void> {}
