import { safePreviewPath } from "./previewUrl";

/**
 * CMS-01 (plan 62 §3): `/cms-preview?path=…`. Only a signed-in editor (a Payload session, checked by
 * `authenticate`) turns draft mode on, and only for a path on this site. Pure apart from the two callbacks, so it
 * is tested without Next or Payload.
 */
export type PreviewDeps = {
  enabled: boolean;
  /** Whether the request carries a valid Payload editor session. */
  authenticate: (headers: Headers) => Promise<boolean>;
  enableDraftMode: () => Promise<void>;
};

const text = (body: string, status: number) => new Response(body, { status, headers: { "content-type": "text/plain; charset=utf-8", "cache-control": "no-store" } });

export async function handlePreview(request: Request, { enabled, authenticate, enableDraftMode }: PreviewDeps): Promise<Response> {
  if (!enabled) return text("Not found", 404);
  const path = safePreviewPath(new URL(request.url).searchParams.get("path"));
  if (!path) return text("Invalid path", 400);
  let editor = false;
  try {
    editor = await authenticate(request.headers);
  } catch {
    editor = false;
  }
  if (!editor) return text("Sign in to the CMS to preview drafts.", 401);
  await enableDraftMode();
  return new Response(null, { status: 307, headers: { location: path, "cache-control": "no-store" } });
}

/** `/cms-preview/exit?path=…`: draft mode off, back to the page (or `/`). Anyone may leave draft mode. */
export async function handlePreviewExit(request: Request, { enabled, disableDraftMode }: { enabled: boolean; disableDraftMode: () => Promise<void> }): Promise<Response> {
  if (!enabled) return text("Not found", 404);
  await disableDraftMode();
  const path = safePreviewPath(new URL(request.url).searchParams.get("path")) ?? "/";
  return new Response(null, { status: 307, headers: { location: path, "cache-control": "no-store" } });
}
