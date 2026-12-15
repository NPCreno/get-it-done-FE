import type { MetadataRoute } from "next";
import { getDeveloperContent, getUpdatesContent } from "@/cms/load";
import { getDeveloperData, projectPath, publishedProjectSlugs } from "@/features/developer/getDeveloperData";
import { SITEMAP_PATHS } from "@/lib/seoRoutes";
import { siteUrl } from "@/lib/siteUrl";
import { updatesPath } from "@/features/updates/select";

/**
 * RD-6 (plan 58 §4): the public pages. DEV-01c: plus each published case study (drafts never appear).
 * CMS-01: the published slugs come from `getDeveloperContent(false)` (never drafts), rendered per request from
 * the loader's tagged cache, so a project published in the CMS appears without a redeploy.
 * UPD-01: plus each published release, `lastModified` from its last edit (the code history has none).
 */
export const dynamic = "force-dynamic";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const [{ content }, { releases }] = await Promise.all([getDeveloperContent(false), getUpdatesContent(false)]);
  const paths = [...SITEMAP_PATHS, ...publishedProjectSlugs(getDeveloperData(content)).map(projectPath)];
  const entry = (path: string) => ({ url: new URL(path, siteUrl()).toString() });
  return [
    ...paths.map(entry),
    ...releases.map((r) => ({ ...entry(updatesPath(r.version)), ...(r.updatedAt ? { lastModified: new Date(r.updatedAt) } : {}) })),
  ];
}
