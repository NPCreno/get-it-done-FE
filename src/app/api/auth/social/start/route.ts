import { NextRequest } from "next/server";
import { isProviderUrl, isSocialMode, isSocialProvider, SOCIAL_COPY, socialErrorText, stateCookieValue } from "@/lib/socialSignIn";
import { DEFAULT_AFTER_LOGIN, safeNext } from "@/lib/safeNext";
import { normalizeRef } from "@/lib/signupRef";
import { isSameOrigin, noStoreJson } from "../../session";
import { accountDeleteSocialStartPath, identityStartPath, socialStartPath } from "@/app/api/paths";
import { accessTokenOf, clearNextCookie, forwardToBackend, setNextCookie, setStateCookie } from "../forward";

/** UX-03: the backend may take up to a minute to wake. */
export const maxDuration = 60;

/**
 * FEAT-04b/04d: `POST /api/auth/social/start {provider, mode, rememberMe?, next?}` → `{url}`. Login asks the BE's
 * public `POST /auth/social/:provider/start` (attested IP); link asks `POST /users/me/identities/:provider/start`
 * and delete `POST /users/me/delete/:provider/start`, both with the caller's access token. A login `next` that
 * `safeNext` accepts (the OAuth consent page) is kept in the httpOnly `gid_social_next` cookie for the callback. The BE's one-time `state` goes into the httpOnly `gid_social` cookie, and the browser is
 * sent to `url` (only a Google or Discord consent page). Answers the BE envelope shape (`{status, data: {url}}` or
 * `{status: "error", message, code?}`) so `apiClient` can call it, with its refresh-and-retry on a TOKEN_* 401.
 */
export async function POST(req: NextRequest) {
  if (!isSameOrigin(req)) return noStoreJson({ status: "error", message: SOCIAL_COPY.startFailed }, 403);
  const raw = (await req.json().catch(() => null)) as Record<string, unknown> | null;
  const provider = raw?.provider;
  const mode = raw?.mode;
  if (!isSocialProvider(provider) || !isSocialMode(mode)) {
    return noStoreJson({ status: "error", message: SOCIAL_COPY.startFailed }, 400);
  }

  const token = mode === "login" ? null : accessTokenOf(req);
  if (mode !== "login" && !token) {
    return noStoreJson({ status: "error", message: SOCIAL_COPY.linkSignedOut, code: "TOKEN_MISSING" }, 401);
  }

  const { status, body } =
    mode === "login"
      ? await forwardToBackend(
          req,
          socialStartPath(provider),
          // ANL-01: the campaign tag, only when it fits (counted if a new account is made).
          {
            rememberMe: raw?.rememberMe === true,
            ...(normalizeRef(raw?.ref) ? { ref: normalizeRef(raw?.ref) } : {}),
            ...(normalizeRef(raw?.campaign) ? { campaign: normalizeRef(raw?.campaign) } : {}),
          },
          null
        )
      : await forwardToBackend(req, mode === "link" ? identityStartPath(provider) : accountDeleteSocialStartPath(provider), {}, token);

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
  const next = mode === "login" && typeof raw?.next === "string" ? safeNext(raw.next) : DEFAULT_AFTER_LOGIN;
  if (next !== DEFAULT_AFTER_LOGIN) setNextCookie(res, next);
  else clearNextCookie(res);
  return res;
}
