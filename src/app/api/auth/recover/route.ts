import { NextRequest, NextResponse } from "next/server";
import { getClientIp } from "@/app/utils/clientIp";
import { recoverPath } from "@/app/api/paths";
import { BACKEND_COLD_START_MS, backendAuthHeaders } from "../session";
import { buildRecoverPayload, toRecoverResponse } from "./payload";

/** UX-03: the backend may take up to a minute to wake; let the function run that long. */
export const maxDuration = 60;

const UNAVAILABLE = "Couldn't reset your password. Try again in a minute.";

// FEAT-12: password reset with a recovery code goes through the server, like signup, so the backend sees the
// attested client IP (SEC-04) and rate limits by it. Nothing here logs the body: it holds a code and a password.
export async function POST(req: NextRequest) {
  let raw: unknown;
  try {
    raw = await req.json();
  } catch {
    return NextResponse.json({ status: "error", message: "Invalid request" }, { status: 400 });
  }

  const payload = buildRecoverPayload(raw);
  if (!payload) {
    return NextResponse.json({ status: "error", message: "Invalid request" }, { status: 400 });
  }

  let apiResponse: Response;
  try {
    apiResponse = await fetch(`${process.env.NEXT_PUBLIC_API_URL}${recoverPath()}`, {
      method: "POST",
      headers: backendAuthHeaders(getClientIp(req.headers)),
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(BACKEND_COLD_START_MS),
    });
  } catch (error) {
    console.error("Recover request failed:", error instanceof Error ? error.name : "network");
    return NextResponse.json({ status: "error", message: UNAVAILABLE }, { status: 502 });
  }

  const body = toRecoverResponse(await apiResponse.json().catch(() => null), apiResponse.ok);
  if (!body) {
    return NextResponse.json({ status: "error", message: UNAVAILABLE }, { status: 502 });
  }
  const response = NextResponse.json(body, { status: apiResponse.status });
  const retryAfter = apiResponse.headers.get("retry-after");
  if (apiResponse.status === 429 && retryAfter) response.headers.set("Retry-After", retryAfter);
  return response;
}
