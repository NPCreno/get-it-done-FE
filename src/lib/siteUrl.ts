/**
 * RD-6 (plan 58 §4): the public origin for absolute URLs in metadata, robots.txt and the sitemap.
 * `NEXT_PUBLIC_SITE_URL` may override it (no Vercel variable is needed: the fallback is the production domain).
 */
export const DEFAULT_SITE_URL = "https://get-it-done-fe.vercel.app";

export function siteUrl(env: string | undefined = process.env.NEXT_PUBLIC_SITE_URL): URL {
  try {
    const url = env ? new URL(env) : null;
    if (url && (url.protocol === "https:" || url.protocol === "http:")) return url;
  } catch {
    /* a malformed value falls back to the production domain */
  }
  return new URL(DEFAULT_SITE_URL);
}
