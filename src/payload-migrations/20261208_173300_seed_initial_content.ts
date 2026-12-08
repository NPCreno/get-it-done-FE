import type { MigrateUpArgs } from "@payloadcms/db-postgres";
import { CODE_DEVELOPER, CODE_HOME } from "../cms/codeContent";
import { toDeveloperDocs, toHomeDocs } from "../cms/seed/toDocs";

/**
 * CMS-01 (plan 62 §4): copies today's code content into the CMS once, so the first CMS page looks exactly like the
 * code page. Idempotent: a global that already has content and a project or experience whose slug/key exists are
 * left alone, so an editor's work is never overwritten. Project status is kept (Stash It stays a draft). No
 * revalidation runs (`disableRevalidate`): nothing is cached from the CMS yet.
 */
const context = { disableRevalidate: true };

export async function up({ payload, req }: MigrateUpArgs): Promise<void> {
  const home = toHomeDocs(CODE_HOME);
  const dev = toDeveloperDocs(CODE_DEVELOPER);
  const base = { req, overrideAccess: true, context } as const;

  const currentHome = await payload.findGlobal({ slug: "home", depth: 0, ...base });
  if (!currentHome.layout?.length) await payload.updateGlobal({ slug: "home", data: home.home, ...base });

  const header = await payload.findGlobal({ slug: "header", depth: 0, ...base });
  if (!header.nav?.length) await payload.updateGlobal({ slug: "header", data: home.header, ...base });

  const footer = await payload.findGlobal({ slug: "footer", depth: 0, ...base });
  if (!footer.tagline) await payload.updateGlobal({ slug: "footer", data: home.footer, ...base });

  const profile = await payload.findGlobal({ slug: "developer-profile", depth: 0, ...base });
  if (!profile.name) await payload.updateGlobal({ slug: "developer-profile", data: dev.profile, ...base });

  for (const project of dev.projects) {
    const found = await payload.find({ collection: "dev-projects", where: { slug: { equals: project.slug } }, limit: 1, draft: true, depth: 0, ...base });
    if (found.totalDocs) continue;
    await payload.create({ collection: "dev-projects", data: project, draft: project._status === "draft", ...base });
  }

  for (const experience of dev.experiences) {
    const found = await payload.find({ collection: "dev-experiences", where: { key: { equals: experience.key } }, limit: 1, depth: 0, ...base });
    if (found.totalDocs) continue;
    await payload.create({ collection: "dev-experiences", data: experience, ...base });
  }
}

/** Content is data an editor may have changed since: going down leaves it in place (the schema migration drops it). */
export async function down(): Promise<void> {}
