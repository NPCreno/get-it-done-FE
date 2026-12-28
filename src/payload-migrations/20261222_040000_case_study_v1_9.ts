import type { MigrateUpArgs } from "@payloadcms/db-postgres";
import { CODE_DEVELOPER } from "../cms/codeContent";
import { CASE_STUDY_SLUG, fillCaseStudyCopy } from "../cms/seed/fillCaseStudy";

/**
 * DEV-04: a CMS database seeded before DEV-04 has no "What I built" or "Technical highlights" on Get It Done. This
 * copies them from the code content, only where both are empty, so an editor's copy is never replaced. Idempotent.
 */
export async function up({ payload, req }: MigrateUpArgs): Promise<void> {
  const base = { req, overrideAccess: true } as const;
  const wrote = await fillCaseStudyCopy(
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
  payload.logger.info({ msg: `[cms] ${CASE_STUDY_SLUG} case study copy: ${wrote ? "filled" : "unchanged (already set)"}` });
}

/** The copy is content an editor may have changed since: going down leaves it in place. */
export async function down(): Promise<void> {}
