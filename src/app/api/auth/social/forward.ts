import { NextRequest, NextResponse } from "next/server";
import { getClientIp } from "@/app/utils/clientIp";
import { SOCIAL_NEXT_COOKIE, SOCIAL_STATE_COOKIE, SOCIAL_STATE_COOKIE_PATH, SOCIAL_STATE_MAX_AGE } from "@/lib/socialSignIn";
import { BACKEND_COLD_START_MS, backendAuthHeaders } from "../session";

/**
 * FEAT-04b: shared by the two social BFF routes. Calls the BE with the attested client IP (login mode) or the
 * caller's access token (link mode: the `access_token` cookie, which the browser sends with a same-origin fetch).
 * Never logs a code, state, token or the BE's body.
 */
export interface Forwarded {
  status: number;
  body: { status?: string; message?: unknown; data?: unknown; code?: unknown };
}

export function accessTokenOf(req: NextRequest): string | null {
  const bearer = req.headers.get("authorization");
  if (bearer?.startsWith("Bearer ") && bearer.length > 7) return bearer.slice(7);
  return req.cookies.get("access_token")?.value || null;
}

export async function forwardToBackend(
  req: NextRequest,
  path: string,
  body: unknown,
  accessToken: string | null
): Promise<Forwarded> {
  const headers = backendAuthHeaders(getClientIp(req.headers));
  if (accessToken) headers.Authorization = `Bearer ${accessToken}`;
  try {
    const res = await fetch(`${process.env.NEXT_PUBLIC_API_URL}${path}`, {
      method: "POST",
      headers,
      body: JSON.stringify(body),
      cache: "no-store",
      signal: AbortSignal.timeout(BACKEND_COLD_START_MS),
    });
    const parsed = (await res.json().catch(() => ({}))) as Forwarded["body"];
    return { status: res.status, body: typeof parsed === "object" && parsed !== null ? parsed : {} };
  } catch {
    console.error("[social] backend unreachable");
    return { status: 0, body: {} };
  }
}

const secure = () => process.env.NODE_ENV === "production";

export function setStateCookie(res: NextResponse, value: string, name: string = SOCIAL_STATE_COOKIE): void {
  res.cookies.set(name, value, {
    httpOnly: true,
    secure: secure(),
    // Lax, not Strict: the cookie is set by our page and read by our page's fetch after the provider's
    // redirect; Lax is enough for that and survives the cross-site navigation in between.
    sameSite: "lax",
    path: SOCIAL_STATE_COOKIE_PATH,
    maxAge: SOCIAL_STATE_MAX_AGE,
  });
}

export function clearStateCookie(res: NextResponse, name: string = SOCIAL_STATE_COOKIE): void {
  res.cookies.set(name, "", {
    httpOnly: true,
    secure: secure(),
    sameSite: "lax",
    path: SOCIAL_STATE_COOKIE_PATH,
    maxAge: 0,
  });
}

/** The login `next` (already `safeNext`-checked) rides next to the state; a start without one clears it. */
export const setNextCookie = (res: NextResponse, next: string) => setStateCookie(res, next, SOCIAL_NEXT_COOKIE);
export const clearNextCookie = (res: NextResponse) => clearStateCookie(res, SOCIAL_NEXT_COOKIE);
