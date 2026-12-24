import { timingSafeEqual } from "node:crypto";
import { NextRequest } from "next/server";
import { trashPurgePath } from "@/app/api/paths";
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
 * FEAT-21: Vercel Cron calls this once a day (vercel.json, 3:30 AM Manila) so the BE's 30-day trash purge runs
 * even though Render's free instance sleeps through most of its hourly runs. The BE does the deleting
 * (`POST /internal/trash/purge`, internal secret); this only wakes it and passes the count on.
 */
export async function GET(req: NextRequest) {
  if (!authorized(req)) return noStoreJson({ status: "error", message: "Not found" }, 404);
  const secret = process.env.INTERNAL_API_SECRET;
  if (!secret) return noStoreJson({ status: "error", message: "Backend secret is not set." }, 503);
  try {
    const res = await fetch(`${process.env.NEXT_PUBLIC_API_URL}${trashPurgePath()}`, {
      method: "POST",
      headers: { "X-Internal-Secret": secret },
      signal: AbortSignal.timeout(BACKEND_COLD_START_MS),
      cache: "no-store",
    });
    const body = (await res.json().catch(() => null)) as { data?: { purged?: unknown } } | null;
    const purged = body?.data?.purged;
    if (res.status !== 200 || typeof purged !== "number") {
      console.error("Trash purge: backend answered", res.status);
      return noStoreJson({ status: "error", message: "The backend couldn't run the purge." }, 502);
    }
    return noStoreJson({ status: "success", data: { purged } }, 200);
  } catch (error) {
    console.error("Trash purge: request failed:", error instanceof Error ? error.name : "unknown");
    return noStoreJson({ status: "error", message: "The backend couldn't run the purge." }, 502);
  }
}
