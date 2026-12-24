import { NextRequest } from "next/server";
import { isProviderUrl, isSocialProvider, SOCIAL_COPY, socialErrorText, stateCookieValue } from "@/lib/socialSignIn";
import { isSameOrigin, noStoreJson } from "../../session";
import { identityStartPath, socialStartPath } from "@/app/api/paths";
import { accessTokenOf, forwardToBackend, setStateCookie } from "../forward";

/** UX-03: the backend may take up to a minute to wake. */
export const maxDuration = 60;

/**
 * FEAT-04b/04d: `POST /api/auth/social/start {provider, mode, rememberMe?}` → `{url}`. Login asks the BE's public
 * `POST /auth/social/:provider/start` (attested IP); link asks `POST /users/me/identities/:provider/start` with the
 * caller's access token. The BE's one-time `state` goes into the httpOnly `gid_social` cookie, and the browser is
 * sent to `url` (only a Google or Discord consent page). Answers the BE envelope shape (`{status, data: {url}}` or
 * `{status: "error", message, code?}`) so `apiClient` can call it, with its refresh-and-retry on a TOKEN_* 401.
 */
export async function POST(req: NextRequest) {
  if (!isSameOrigin(req)) return noStoreJson({ status: "error", message: SOCIAL_COPY.startFailed }, 403);
  const raw = (await req.json().catch(() => null)) as Record<string, unknown> | null;
  const provider = raw?.provider;
  const mode = raw?.mode;
  if (!isSocialProvider(provider) || (mode !== "login" && mode !== "link")) {
    return noStoreJson({ status: "error", message: SOCIAL_COPY.startFailed }, 400);
  }

  const token = mode === "link" ? accessTokenOf(req) : null;
  if (mode === "link" && !token) {
    return noStoreJson({ status: "error", message: SOCIAL_COPY.linkSignedOut, code: "TOKEN_MISSING" }, 401);
  }

  const { status, body } =
    mode === "login"
      ? await forwardToBackend(req, socialStartPath(provider), { rememberMe: raw?.rememberMe === true }, null)
      : await forwardToBackend(req, identityStartPath(provider), {}, token);

  const data = body.data as { url?: unknown; state?: unknown } | undefined;
  if (status !== 200 || !isProviderUrl(provider, data?.url) || typeof data?.state !== "string") {
    // A TOKEN_* 401 keeps its code so the browser client refreshes and retries.
    const code = typeof body.code === "string" && body.code.startsWith("TOKEN_") ? body.code : undefined;
    return noStoreJson(
      { status: "error", message: status === 404 || status === 429 ? socialErrorText(status, body.message) : SOCIAL_COPY.startFailed, code },
      status === 0 || status === 200 ? 502 : status
    );
  }

  const res = noStoreJson({ status: "success", data: { url: data.url } }, 200);
  setStateCookie(res, stateCookieValue(mode, provider, data.state));
  return res;
}
