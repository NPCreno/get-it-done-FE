import type { MetadataRoute } from "next";
import { SITEMAP_PATHS } from "@/lib/seoRoutes";
import { siteUrl } from "@/lib/siteUrl";

/** RD-6 (plan 58 §4): the public pages. */
export default function sitemap(): MetadataRoute.Sitemap {
  return SITEMAP_PATHS.map((path) => ({ url: new URL(path, siteUrl()).toString() }));
}
