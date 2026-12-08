/**
 * CMS-01 (plan 62 §1): the CMS is on only with its own database URL and a real secret. Anything else, including a
 * short secret, is off: the build passes, `/admin`, `/cms-api` and `/cms-preview` answer 404, and the pages use the
 * code content. Vercel preview builds run this way (the CMS variables are set for Production only).
 */
export const CMS_SECRET_MIN_LENGTH = 32;

type Env = Record<string, string | undefined>;

export function cmsEnabled(env: Env = process.env): boolean {
  return Boolean(env.DATABASE_URI_CMS?.trim()) && (env.PAYLOAD_SECRET?.length ?? 0) >= CMS_SECRET_MIN_LENGTH;
}

/** Vercel Blob is used for uploads only when its token is set; otherwise local files (development) or no uploads. */
export function blobEnabled(env: Env = process.env): boolean {
  return Boolean(env.BLOB_READ_WRITE_TOKEN?.trim());
}

/** Uploads need somewhere to keep the files: Vercel Blob, or a local disk. On Vercel (`VERCEL` set) there is no disk. */
export function uploadsAllowed(env: Env = process.env): boolean {
  return blobEnabled(env) || !env.VERCEL;
}

/** The CMS paths Payload owns. The proxy skips the app's JWT logic for them; Payload has its own auth. */
export const CMS_ROUTES = ["/admin", "/cms-api", "/cms-preview", "/cms-media"] as const;

export function isCmsRoute(pathname: string): boolean {
  return CMS_ROUTES.some((route) => pathname === route || pathname.startsWith(`${route}/`));
}

/**
 * Paths that would create the first editor without one existing. The first editor comes from `pnpm cms:setup`
 * (plan 62 §8), so in production these always answer 404, even before setup.
 */
export function isFirstUserPath(pathname: string): boolean {
  const p = pathname.replace(/\/+$/, "");
  return p === "/admin/create-first-user" || p === "/cms-api/cms-users/first-register";
}
