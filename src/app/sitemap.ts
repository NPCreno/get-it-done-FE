import type { MetadataRoute } from "next";
import { getDeveloperContent } from "@/cms/load";
import { getDeveloperData, projectPath, publishedProjectSlugs } from "@/features/developer/getDeveloperData";
import { SITEMAP_PATHS } from "@/lib/seoRoutes";
import { siteUrl } from "@/lib/siteUrl";

/**
 * RD-6 (plan 58 §4): the public pages. DEV-01c: plus each published case study (drafts never appear).
 * CMS-01: the published slugs come from `getDeveloperContent(false)` (never drafts), rendered per request from
 * the loader's tagged cache, so a project published in the CMS appears without a redeploy.
 */
export const dynamic = "force-dynamic";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const { content } = await getDeveloperContent(false);
  const paths = [...SITEMAP_PATHS, ...publishedProjectSlugs(getDeveloperData(content)).map(projectPath)];
  return paths.map((path) => ({ url: new URL(path, siteUrl()).toString() }));
}
