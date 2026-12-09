/**
 * DEV-02 (plan 63 §4): a portfolio image may be a static file in `public/developer/` instead of an upload, so the
 * code content and the CMS show the same files with no Blob dependency. Only lowercase path segments under
 * `/developer/` ending in an image extension: no `..`, no query, no other origin.
 */
export const STATIC_SRC = /^\/developer\/(?:[a-z0-9-]+\/)*[a-z0-9-]+\.(?:webp|png|jpg|jpeg|avif)$/;

export const isStaticSrc = (v: unknown): v is string => typeof v === "string" && STATIC_SRC.test(v);

/** The `staticSrc` field's validator: empty, or a path under `/developer/`. */
export function validStaticSrc(v: unknown): true | string {
  if (v === undefined || v === null || v === "") return true;
  return isStaticSrc(v) ? true : "A path under /developer/, e.g. /developer/get-it-done/cover.webp.";
}
