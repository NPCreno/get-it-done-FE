import { NextRequest, NextResponse } from "next/server";
import { jwtVerify, errors } from "jose";
import { getClientIp } from "./app/utils/clientIp";
import { refreshWithBackend, setSessionCookies } from "./app/api/auth/session";
import { cmsEnabled, isCmsRoute, isFirstUserPath } from "./cms/enabled";
import { isOpenRoute } from "./lib/openRoutes";
import { loginPathFor, safeNext } from "./lib/safeNext";
import { CSP_REPORT_PATH, cspFor, newNonce, NONCE_HEADER } from "./lib/csp";
import { VITALS_PATH } from "./lib/vitals";
const JWT_SECRET = process.env.JWT_SECRET;
const JWT_ALGORITHM = 'HS256';

if (!JWT_SECRET) {
  throw new Error("JWT_SECRET must be set before the application starts.");
}

const secretKey = new TextEncoder().encode(JWT_SECRET);

// Pages anyone can open (the landing page "/" is handled separately).
const publicRoutes = ["/login", "/signup", "/forgot-password"];
// Auth route handlers: they must work without a valid session. /api/auth/refresh
// MUST be here, or the proxy would rotate the cookie before the handler runs.
// FEAT-12: /api/auth/recover resets a forgotten password with a recovery code, signed out.
// FEAT-02: /api/auth/password-reset/request and /confirm (a prefix) reset it by email link, signed out.
// FEAT-13: /api/auth/verify-email confirms the email from the link, signed in or out (another device).
// FEAT-04b: /api/auth/social/start and /callback (a prefix) sign in with Google or Discord, signed out, and
// connect one from Settings (they read the access token themselves).
const authApiRoutes = [
  "/api/auth/login",
  "/api/auth/signup",
  "/api/auth/logout",
  "/api/auth/refresh",
  "/api/auth/recover",
  "/api/auth/password-reset",
  "/api/auth/verify-email",
  "/api/auth/social",
];
// OPS-11: Vercel Cron calls these with no session; each handler checks `Authorization: Bearer CRON_SECRET` itself.
const cronApiRoutes = ["/api/cron"];
// Every other route is protected by default.

const REFRESH_WINDOW_SECONDS = 60;

function isRoute(pathname: string, route: string) {
  return pathname === route || pathname.startsWith(`${route}/`);
}

function isPrefetch(req: NextRequest) {
  return (
    req.headers.get("next-router-prefetch") === "1" ||
    req.headers.get("purpose") === "prefetch"
  );
}

/** Next's draft-mode cookie (set by /cms-preview after the editor's Payload session is checked). */
function isDraftMode(req: NextRequest) {
  return Boolean(req.cookies.get("__prerender_bypass")?.value);
}

function notFoundResponse() {
  return new NextResponse("Not found", { status: 404, headers: { "content-type": "text/plain; charset=utf-8" } });
}

function verifyAccessToken(token: string) {
  return jwtVerify(token, secretKey, { algorithms: [JWT_ALGORITHM] });
}

/** `/login`, plus `next` only for the OAuth consent page (FEAT-07d): other routes behave as before. */
function loginUrl(req: NextRequest) {
  return new URL(loginPathFor(req.nextUrl.pathname, req.nextUrl.search), req.url);
}

function redirectToLogin(req: NextRequest) {
  const response = NextResponse.redirect(loginUrl(req));
  response.cookies.delete("access_token");
  response.cookies.delete("refresh_token");
  return response;
}

/**
 * Mandatory/proactive refresh outcome:
 *  ok          -> continue with new cookies
 *  invalid     -> definitive (the backend replays concurrent rotations), go to login
 *  unavailable -> continue, cookies untouched; the page's own API calls retry
 */
async function refreshAndContinue(req: NextRequest, refreshToken: string, pass: Pass) {
  const outcome = await refreshWithBackend(refreshToken, getClientIp(req.headers));
  if (outcome.kind === "ok") {
    const response = pass();
    setSessionCookies(response, outcome.tokens);
    return response;
  }
  if (outcome.kind === "invalid") return redirectToLogin(req);
  return pass();
}

/** Continue to the page or route handler (with the request headers the CSP needs). */
type Pass = () => NextResponse;

/**
 * SEC-10: every response the proxy answers carries the Content Security Policy (`src/lib/csp.ts`). For the site
 * policy the request carries it too, with the nonce in `x-nonce`: Next reads the nonce from the request's policy and
 * puts it on its own scripts, and the layouts put it on the two inline theme scripts.
 */
function withCsp(req: NextRequest, nonce: string) {
  const csp = cspFor(req.nextUrl.pathname, nonce);
  const headers = new Headers(req.headers);
  if (csp.nonced) {
    headers.set(NONCE_HEADER, nonce);
    headers.set(csp.name.toLowerCase(), csp.value);
  }
  const pass: Pass = () => NextResponse.next({ request: { headers } });
  const send = (response: NextResponse | Response) => {
    response.headers.set(csp.name, csp.value);
    response.headers.set("Reporting-Endpoints", `csp="${CSP_REPORT_PATH}"`);
    return response;
  };
  return { pass, send };
}

// NEXT-16: Next 16 renamed Middleware to Proxy (`src/proxy.ts`, export `proxy`). It runs on the Node runtime.
export async function proxy(req: NextRequest) {
  const { pass, send } = withCsp(req, newNonce());
  return send(await route(req, pass));
}

async function route(req: NextRequest, pass: Pass): Promise<NextResponse | Response> {
  const { pathname } = req.nextUrl;

  // SEC-10: violation reports come from any visitor, signed in or not.
  if (pathname === CSP_REPORT_PATH) return pass();
  // PERF-03: Core Web Vitals beacons come from any visitor too.
  if (pathname === VITALS_PATH) return pass();

  // CMS-01: Payload owns /admin, /cms-api, /cms-preview and /cms-media and has its own auth, so the app's JWT and
  // refresh logic is skipped. With the CMS off they are 404. In production nobody can create the first editor
  // through the admin (plan 62 §8: `pnpm cms:setup` does), so those paths are always 404 there.
  if (isCmsRoute(pathname)) {
    if (!cmsEnabled() || (process.env.NODE_ENV === "production" && isFirstUserPath(pathname))) return notFoundResponse();
    return pass();
  }

  // Open routes (the demo): no token check, no cookie change, no redirect, even when signed in.
  if (isOpenRoute(pathname)) return pass();

  const token = req.cookies.get("access_token")?.value;
  const refreshToken = req.cookies.get("refresh_token")?.value;

  // Cron endpoints check their own secret and never touch cookies
  if (cronApiRoutes.some(route => isRoute(pathname, route))) {
    return NextResponse.next();
  }

  // Auth endpoints handle their own cookies
  if (authApiRoutes.some(route => isRoute(pathname, route))) {
    return pass();
  }

  // Public pages: allow anyone, send signed-in users to the dashboard, or back to the consent
  // page when a validated `next` points there (FEAT-07d).
  if (pathname === "/" || publicRoutes.some(route => isRoute(pathname, route))) {
    // CMS-01: an editor previewing the homepage (Next draft mode) stays on it, even when signed in to the app.
    // UX only: the page itself checks draft mode, so a forged cookie only skips this redirect.
    if (token && !(pathname === "/" && isDraftMode(req))) {
      try {
        await verifyAccessToken(token);
        return NextResponse.redirect(new URL(safeNext(req.nextUrl.searchParams.get("next")), req.url));
      } catch (err) {
        // Expired tokens are left alone so the user can sign in again.
        // Forged or malformed tokens are cleared.
        if (!(err instanceof errors.JWTExpired)) {
          const response = pass();
          response.cookies.delete("access_token");
          response.cookies.delete("refresh_token");
          return response;
        }
      }
    }
    return pass();
  }

  // Everything else requires a cryptographically valid access token
  if (!token && !refreshToken) {
    return NextResponse.redirect(loginUrl(req));
  }

  // No access token (e.g. the cookie expired) but a refresh token exists
  if (!token) {
    return refreshAndContinue(req, refreshToken!, pass);
  }

  try {
    const { payload } = await verifyAccessToken(token);
    const now = Math.floor(Date.now() / 1000);

    // Valid but about to expire: refresh ahead of time, except for prefetches
    // (hover storms would otherwise trigger many rotations).
    if (
      refreshToken &&
      !isPrefetch(req) &&
      payload.exp &&
      payload.exp - now < REFRESH_WINDOW_SECONDS
    ) {
      const outcome = await refreshWithBackend(refreshToken, getClientIp(req.headers));
      if (outcome.kind === "ok") {
        const response = pass();
        setSessionCookies(response, outcome.tokens);
        return response;
      }
      // The token is still valid, so a failed proactive refresh never blocks the request.
    }

    return pass();
  } catch (err) {
    // Only a genuinely expired token may be refreshed.
    // Bad signature, malformed token or wrong claims are rejected.
    if (err instanceof errors.JWTExpired) {
      if (refreshToken) return refreshAndContinue(req, refreshToken, pass);
    } else {
      console.error("Access token rejected:", err instanceof Error ? err.message : err);
    }
    return redirectToLogin(req);
  }
}

// Keep this a static literal: Next reads it at build time.
export const config = {
  matcher: [
    // Public assets bypass auth by file extension (BUG-03). A new asset type in `public/` must be added here.
    '/((?!_next/static|_next/image|favicon\\.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp|avif|ico|mp3|wav|ogg|woff2?)$).*)',
  ],
};
