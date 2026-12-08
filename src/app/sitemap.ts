import type { MetadataRoute } from "next";
import { projectPath, publishedProjectSlugs } from "@/features/developer/getDeveloperData";
import { SITEMAP_PATHS } from "@/lib/seoRoutes";
import { siteUrl } from "@/lib/siteUrl";

/** RD-6 (plan 58 §4): the public pages. DEV-01c: plus each published case study (drafts never appear). */
export default function sitemap(): MetadataRoute.Sitemap {
  const paths = [...SITEMAP_PATHS, ...publishedProjectSlugs().map(projectPath)];
  return paths.map((path) => ({ url: new URL(path, siteUrl()).toString() }));
}
