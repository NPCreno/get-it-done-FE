import { siteUrl } from "../lib/siteUrl";

/**
 * CMS-01 (plan 62 §3): live preview. The admin loads `/cms-preview?path=…` in its iframe; that route checks the
 * editor's Payload session, turns on draft mode and redirects to `path`.
 */
export function previewUrl(path: string, origin: string = siteUrl().origin): string {
  return `${origin}/cms-preview?path=${encodeURIComponent(path)}`;
}

/**
 * Only a path on this site: it starts with one `/`, has no backslash, no control characters, and stays on this
 * origin once resolved (so `//evil.test`, `/\evil.test`, `https://…` and `javascript:` are all refused).
 */
export function safePreviewPath(path: unknown): string | null {
  if (typeof path !== "string" || !path.startsWith("/") || path.startsWith("//")) return null;
  if (/[\\\s\u0000-\u001f\u007f]/.test(path)) return null;
  try {
    const base = "https://preview.invalid";
    const u = new URL(path, base);
    if (u.origin !== base) return null;
    return `${u.pathname}${u.search}${u.hash}`;
  } catch {
    return null;
  }
}
