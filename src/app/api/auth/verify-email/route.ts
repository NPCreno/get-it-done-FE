import { NextRequest, NextResponse } from "next/server";
import { getClientIp } from "@/app/utils/clientIp";
import { verifyEmailPath } from "@/app/api/paths";
import { BACKEND_COLD_START_MS, backendAuthHeaders } from "../session";
import { buildVerifyEmailPayload, toVerifyResponse } from "./payload";

/** UX-03: the backend may take up to a minute to wake; let the function run that long. */
export const maxDuration = 60;

const UNAVAILABLE = "Couldn't confirm your email. Try again in a minute.";

/**
 * FEAT-13: `/verify-email` posts the link's token here. Through the server like the reset routes, so the backend
 * sees the attested client IP and rate limits by it. Forwards only `token`; never logs the body. Status codes
 * pass through (200, 400, 429), and so does a 429's `Retry-After`.
 */
export async function POST(req: NextRequest) {
  let raw: unknown;
  try {
    raw = await req.json();
  } catch {
    return NextResponse.json({ status: "error", message: "Invalid request" }, { status: 400 });
  }
  const payload = buildVerifyEmailPayload(raw);
  if (!payload) return NextResponse.json({ status: "error", message: "Invalid request" }, { status: 400 });

  let apiResponse: Response;
  try {
    apiResponse = await fetch(`${process.env.NEXT_PUBLIC_API_URL}${verifyEmailPath()}`, {
      method: "POST",
      headers: backendAuthHeaders(getClientIp(req.headers)),
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(BACKEND_COLD_START_MS),
    });
  } catch (error) {
    console.error("Email verification request failed:", error instanceof Error ? error.name : "network");
    return NextResponse.json({ status: "error", message: UNAVAILABLE }, { status: 502 });
  }

  const body = toVerifyResponse(await apiResponse.json().catch(() => null), apiResponse.ok);
  if (!body) return NextResponse.json({ status: "error", message: UNAVAILABLE }, { status: 502 });
  const response = NextResponse.json(body, { status: apiResponse.status });
  const retryAfter = apiResponse.headers.get("retry-after");
  if (apiResponse.status === 429 && retryAfter) response.headers.set("Retry-After", retryAfter);
  return response;
}
