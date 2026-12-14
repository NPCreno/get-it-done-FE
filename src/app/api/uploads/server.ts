import { jwtVerify } from "jose";
import type { NextRequest } from "next/server";
import { getClientIp } from "@/app/utils/clientIp";
import { tokenUserId } from "@/lib/sessionUser";
import { storeHost } from "@/lib/bulletin/uploadRules";
import { BACKEND_COLD_START_MS, noStoreJson } from "../auth/session";

/**
 * FEAT-16 upload routes (server only). The user is the one in the verified access token (the Bearer header the
 * app sends, or the session cookie). The backend only records or deletes an upload when the website asks, so
 * these calls carry the internal secret as well as the user's token.
 */
export interface SessionUser {
  userId: string;
  token: string;
}

export async function sessionUser(req: NextRequest): Promise<SessionUser | null> {
  const secret = process.env.JWT_SECRET;
  if (!secret) return null;
  const auth = req.headers.get("authorization");
  const token = auth?.startsWith("Bearer ") ? auth.slice(7) : req.cookies.get("access_token")?.value;
  if (!token) return null;
  try {
    await jwtVerify(token, new TextEncoder().encode(secret), { algorithms: ["HS256"] });
  } catch {
    return null;
  }
  const userId = tokenUserId(token);
  return userId ? { userId, token } : null;
}

export const blobConfigured = () => Boolean(process.env.BLOB_READ_WRITE_TOKEN);

export const thisStoreHost = () => storeHost(process.env.BLOB_STORE_ID);

export const fail = (message: string, status: number) => noStoreJson({ status: "error", message }, status);

/** A backend call as this user, through the website (internal secret attached). */
export async function backend(
  req: NextRequest,
  user: SessionUser,
  path: string,
  init: { method: "GET" | "POST" | "DELETE"; body?: unknown }
): Promise<{ status: number; json: unknown } | null> {
  const headers: Record<string, string> = { Authorization: `Bearer ${user.token}` };
  if (init.body !== undefined) headers["Content-Type"] = "application/json";
  const secret = process.env.INTERNAL_API_SECRET;
  if (secret) headers["X-Internal-Secret"] = secret;
  const ip = getClientIp(req.headers);
  if (secret && ip) headers["X-Client-IP"] = ip;
  try {
    const res = await fetch(`${process.env.NEXT_PUBLIC_API_URL}${path}`, {
      method: init.method,
      headers,
      body: init.body === undefined ? undefined : JSON.stringify(init.body),
      signal: AbortSignal.timeout(BACKEND_COLD_START_MS),
      cache: "no-store",
    });
    return { status: res.status, json: await res.json().catch(() => null) };
  } catch (error) {
    console.error("Upload backend call failed:", error instanceof Error ? error.name : "network");
    return null;
  }
}
