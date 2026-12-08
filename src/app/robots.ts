import type { MetadataRoute } from "next";
import { ROBOTS_ALLOW, ROBOTS_DISALLOW } from "@/lib/seoRoutes";
import { siteUrl } from "@/lib/siteUrl";

/** RD-6 (plan 58 §4): the marketing pages and the demo are for crawlers; the signed-in app and the API are not. */
export default function robots(): MetadataRoute.Robots {
  return {
    rules: { userAgent: "*", allow: ROBOTS_ALLOW, disallow: ROBOTS_DISALLOW },
    sitemap: new URL("/sitemap.xml", siteUrl()).toString(),
  };
}
