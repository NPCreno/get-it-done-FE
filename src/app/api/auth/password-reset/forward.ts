import { NextRequest, NextResponse } from "next/server";
import { getClientIp } from "@/app/utils/clientIp";
import { BACKEND_COLD_START_MS, backendAuthHeaders } from "../session";
import { toResetResponse } from "./payload";

/**
 * FEAT-02: the two reset routes go through the server, like signup and recover, so the backend sees the
 * attested client IP (SEC-04) and rate limits by it. Nothing here logs the body: it holds an email, a token or a
 * password. Status codes pass through (202, 200, 400, 429, 503), and so does a 429's `Retry-After`.
 */
export async function forwardReset<T>(
  req: NextRequest,
  opts: { path: string; build: (raw: unknown) => T | null; withData: boolean; unavailable: string }
): Promise<NextResponse> {
  let raw: unknown;
  try {
    raw = await req.json();
  } catch {
    return NextResponse.json({ status: "error", message: "Invalid request" }, { status: 400 });
  }

  const payload = opts.build(raw);
  if (!payload) {
    return NextResponse.json({ status: "error", message: "Invalid request" }, { status: 400 });
  }

  let apiResponse: Response;
  try {
    apiResponse = await fetch(`${process.env.NEXT_PUBLIC_API_URL}${opts.path}`, {
      method: "POST",
      headers: backendAuthHeaders(getClientIp(req.headers)),
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(BACKEND_COLD_START_MS),
    });
  } catch (error) {
    console.error("Password reset request failed:", error instanceof Error ? error.name : "network");
    return NextResponse.json({ status: "error", message: opts.unavailable }, { status: 502 });
  }

  const body = toResetResponse(await apiResponse.json().catch(() => null), apiResponse.ok, opts.withData);
  if (!body) {
    return NextResponse.json({ status: "error", message: opts.unavailable }, { status: 502 });
  }
  const response = NextResponse.json(body, { status: apiResponse.status });
  const retryAfter = apiResponse.headers.get("retry-after");
  if (apiResponse.status === 429 && retryAfter) response.headers.set("Retry-After", retryAfter);
  return response;
}
