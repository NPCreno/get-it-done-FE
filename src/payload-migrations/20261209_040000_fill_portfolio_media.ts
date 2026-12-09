import type { MigrateUpArgs } from "@payloadcms/db-postgres";
import { CODE_DEVELOPER } from "../cms/codeContent";
import { fillPortfolioMedia } from "../cms/seed/fillMedia";

/**
 * DEV-02 (plan 63 §4): a CMS database seeded before DEV-02 has no screenshots on Get It Done and Stash It. This
 * fills their `media` from the code content (static files in `public/developer/`), only where it is empty, so an
 * editor's images are never replaced. Idempotent (`fillPortfolioMedia`). On a fresh database the seed already
 * wrote the media, so this changes nothing. Revalidation runs as for an editor's save: inside a Next request it
 * expires `cms:developer`; from the CLI it is ignored.
 */
export async function up({ payload, req }: MigrateUpArgs): Promise<void> {
  const base = { req, overrideAccess: true } as const;
  const filled = await fillPortfolioMedia(
    {
      findLatest: async (slug) => {
        const found = await payload.find({ collection: "dev-projects", where: { slug: { equals: slug } }, limit: 1, draft: true, depth: 0, ...base });
        return found.docs[0];
      },
      update: async (id, data, { draft }) => {
        await payload.update({ collection: "dev-projects", id, data, draft, depth: 0, ...base });
      },
    },
    CODE_DEVELOPER
  );
  payload.logger.info({ msg: `[cms] portfolio media filled: ${filled.length ? filled.join(", ") : "none (already set)"}` });
}

/** The images are content an editor may have changed since: going down leaves them in place. */
export async function down(): Promise<void> {}
