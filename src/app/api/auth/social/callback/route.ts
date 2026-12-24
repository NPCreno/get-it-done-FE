import { NextRequest } from "next/server";
import { APPEARANCE_COOKIE, APPEARANCE_COOKIE_MAX_AGE, appearanceFromLogin, cookieValue } from "@/lib/appearance";
import {
  isSocialProvider,
  parseStateCookie,
  SOCIAL_COPY,
  SOCIAL_NEXT_COOKIE,
  SOCIAL_STATE_COOKIE,
  socialDoneHref,
  socialErrorText,
} from "@/lib/socialSignIn";
import { clearSessionCookies, isSameOrigin, noStoreJson, parseSessionTokens, setSessionCookies } from "../../session";
import { accountDeleteSocialPath, identityCallbackPath, socialCallbackPath } from "@/app/api/paths";
import { accessTokenOf, clearNextCookie, clearStateCookie, forwardToBackend } from "../forward";

/** UX-03: the backend may take up to a minute to wake. */
export const maxDuration = 60;

const CODE_RE = /^[\x21-\x7e]{1,2048}$/;

/**
 * FEAT-04b/04d: `POST /api/auth/social/callback {provider, code, state}` from `/auth/callback/<provider>`. The
 * `state` must equal the one in the `gid_social` cookie this browser got from `/api/auth/social/start` (else the
 * provider's answer belongs to a sign-in started elsewhere). Login mode: BE `POST /auth/social/:provider/callback`
 * with the attested IP, then the session cookies (and the RD-3 appearance cookie), like `/api/auth/login`, and
 * `href` is the `gid_social_next` consent page (checked again with `safeNext`) or the dashboard. Link mode: BE
 * `POST /users/me/identities/:provider/callback` with the caller's access token. Delete mode: BE
 * `POST /users/me/delete/:provider` with the access token; success clears the session cookies (the BE has
 * already revoked every session) and `href` is `/`. Answers
 * `{success, mode, href}` (where to go next) or `{success: false, mode, message}`; never the BE's tokens.
 */
export async function POST(req: NextRequest) {
  if (!isSameOrigin(req)) return noStoreJson({ success: false, mode: null, message: SOCIAL_COPY.incomplete }, 403);
  const raw = (await req.json().catch(() => null)) as Record<string, unknown> | null;
  const provider = raw?.provider;
  const code = raw?.code;
  const state = raw?.state;
  const cookie = parseStateCookie(req.cookies.get(SOCIAL_STATE_COOKIE)?.value);

  if (
    !isSocialProvider(provider) ||
    typeof code !== "string" ||
    !CODE_RE.test(code) ||
    typeof state !== "string" ||
    !cookie ||
    cookie.provider !== provider ||
    cookie.state !== state
  ) {
    const res = noStoreJson(
      { success: false, mode: cookie?.mode ?? null, message: SOCIAL_COPY.incomplete },
      400
    );
    // A forged or stale answer must not burn the real sign-in this browser is waiting for.
    if (cookie && typeof state === "string" && cookie.state === state) clearStateCookie(res);
    return res;
  }

  const { mode } = cookie;
  const token = mode === "login" ? null : accessTokenOf(req);
  if (mode !== "login" && !token) {
    return noStoreJson({ success: false, mode, message: SOCIAL_COPY.linkSignedOut }, 401);
  }

  const { status, body } =
    mode === "login"
      ? await forwardToBackend(req, socialCallbackPath(provider), { code, state }, null)
      : await forwardToBackend(
          req,
          mode === "link" ? identityCallbackPath(provider) : accountDeleteSocialPath(provider),
          { code, state },
          token
        );

  // A TOKEN_* 401 comes from the BE guard before the state is used: keep the cookie so a retry can work.
  const tokenFailure = status === 401 && typeof body.code === "string" && body.code.startsWith("TOKEN_");
  if (tokenFailure) {
    return noStoreJson({ success: false, mode, message: SOCIAL_COPY.linkSignedOut, code: body.code }, 401);
  }

  if (status === 200 && mode !== "login") {
    const res = noStoreJson({ success: true, mode, href: socialDoneHref(mode, provider) }, 200);
    clearStateCookie(res);
    if (mode === "delete") clearSessionCookies(res);
    return res;
  }

  const tokens = status === 200 ? parseSessionTokens(body.data) : null;
  if (!tokens) {
    const res = noStoreJson(
      { success: false, mode, message: socialErrorText(status, body.message) },
      status === 0 || status === 200 ? 502 : status
    );
    clearStateCookie(res);
    return res;
  }

  const next = req.cookies.get(SOCIAL_NEXT_COOKIE)?.value ?? null;
  const res = noStoreJson({ success: true, mode, href: socialDoneHref(mode, provider, next) }, 200);
  setSessionCookies(res, tokens);
  clearStateCookie(res);
  clearNextCookie(res);
  const appearance = appearanceFromLogin(body.data);
  if (appearance) {
    res.cookies.set(APPEARANCE_COOKIE, cookieValue(appearance), {
      path: "/",
      maxAge: APPEARANCE_COOKIE_MAX_AGE,
      sameSite: "lax",
      httpOnly: false,
    });
  }
  return res;
}
