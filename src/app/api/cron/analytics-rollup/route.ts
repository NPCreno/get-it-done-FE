import { timingSafeEqual } from "node:crypto";
import { NextRequest } from "next/server";
import { analyticsRollupPath } from "@/app/api/paths";
import { BACKEND_COLD_START_MS, noStoreJson } from "../../auth/session";

export const maxDuration = 60;
export const dynamic = "force-dynamic";

function authorized(req: NextRequest): boolean {
  const secret = process.env.CRON_SECRET;
  if (!secret || secret.length < 16) return false;
  const given = Buffer.from(req.headers.get("authorization") ?? "");
  const want = Buffer.from(`Bearer ${secret}`);
  return given.length === want.length && timingSafeEqual(given, want);
}

/**
 * ANL-01: Vercel Cron calls this once a day (vercel.json, 8:40 AM Manila = 00:40 UTC) so the BE rolls up the closed
 * UTC days into daily_stats even though Render's free instance sleeps through its own 00:20 UTC run. The BE does the
 * work (`POST /internal/analytics/rollup`, internal secret, idempotent); this only wakes it and passes the count on.
 */
export async function GET(req: NextRequest) {
  if (!authorized(req)) return noStoreJson({ status: "error", message: "Not found" }, 404);
  const secret = process.env.INTERNAL_API_SECRET;
  if (!secret) return noStoreJson({ status: "error", message: "Backend secret is not set." }, 503);
  try {
    const res = await fetch(`${process.env.NEXT_PUBLIC_API_URL}${analyticsRollupPath()}`, {
      method: "POST",
      headers: { "X-Internal-Secret": secret },
      signal: AbortSignal.timeout(BACKEND_COLD_START_MS),
      cache: "no-store",
    });
    const body = (await res.json().catch(() => null)) as { data?: { days?: unknown } } | null;
    const days = body?.data?.days;
    if (res.status !== 200 || typeof days !== "number") {
      console.error("Analytics rollup: backend answered", res.status);
      return noStoreJson({ status: "error", message: "The backend couldn't run the rollup." }, 502);
    }
    return noStoreJson({ status: "success", data: { days } }, 200);
  } catch (error) {
    console.error("Analytics rollup: request failed:", error instanceof Error ? error.name : "unknown");
    return noStoreJson({ status: "error", message: "The backend couldn't run the rollup." }, 502);
  }
}
