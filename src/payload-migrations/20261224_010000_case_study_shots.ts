import type { MigrateUpArgs } from "@payloadcms/db-postgres";
import { CODE_DEVELOPER } from "../cms/codeContent";
import { addCaseStudyShots } from "../cms/seed/fillMedia";

/**
 * DEV-07: a CMS database seeded before DEV-06 has Get It Done's first nine screens only. This adds the Boards,
 * Repeating tasks, Bulletin and Release history rows (static files in `public/developer/`) where they are
 * missing, keeping every existing row. Idempotent (`addCaseStudyShots`). `pnpm cms:portfolio-media` then links
 * their HD masters, as for the other screens.
 */
export async function up({ payload, req }: MigrateUpArgs): Promise<void> {
  const base = { req, overrideAccess: true } as const;
  const added = await addCaseStudyShots(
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
  payload.logger.info({ msg: `[cms] get-it-done case study shots: ${added.length ? added.join(", ") : "none (already set)"}` });
}

/** The rows are content an editor may have changed since: going down leaves them in place. */
export async function down(): Promise<void> {}
