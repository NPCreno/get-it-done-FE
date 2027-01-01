import { timingSafeEqual } from "node:crypto";
import { NextRequest } from "next/server";
import { del, list } from "@vercel/blob";
import { uploadsReferencedPath } from "@/app/api/paths";
import { UPLOAD_SWEEP } from "@/app/contracts/bulletin";
import { chunk, MAX_DELETES_PER_RUN, planSweep, SWEPT, sweepCandidates, sweepDeletes, type SweepBlob } from "@/lib/bulletin/uploadSweep";
import { BACKEND_COLD_START_MS, noStoreJson } from "../../auth/session";
import { blobConfigured, thisStoreHost } from "../../uploads/server";

export const maxDuration = 60;
export const dynamic = "force-dynamic";

/** Pages of 1000 listed per run; a store this big would need a rethink anyway. */
const MAX_PAGES = 20;

function authorized(req: NextRequest): boolean {
  const secret = process.env.CRON_SECRET;
  if (!secret || secret.length < 16) return false;
  const given = Buffer.from(req.headers.get("authorization") ?? "");
  const want = Buffer.from(`Bearer ${secret}`);
  return given.length === want.length && timingSafeEqual(given, want);
}

async function listUploads(): Promise<SweepBlob[]> {
  const out: SweepBlob[] = [];
  for (const folder of SWEPT) {
    let cursor: string | undefined;
    for (let page = 0; page < MAX_PAGES; page++) {
      const res = await list({ prefix: `${folder}/`, limit: 1000, cursor });
      out.push(...res.blobs.map((b) => ({ url: b.url, pathname: b.pathname, size: b.size, uploadedAt: new Date(b.uploadedAt) })));
      if (!res.hasMore || !res.cursor) break;
      cursor = res.cursor;
    }
  }
  return out;
}

/** The addresses a record still uses, or null on any failure (then nothing is deleted). */
async function recordedUrls(urls: string[]): Promise<Set<string> | null> {
  const secret = process.env.INTERNAL_API_SECRET;
  if (!secret) return null;
  const used = new Set<string>();
  for (const part of chunk(urls, UPLOAD_SWEEP.referencedMax)) {
    try {
      const res = await fetch(`${process.env.NEXT_PUBLIC_API_URL}${uploadsReferencedPath()}`, {
        method: "POST",
        headers: { "Content-Type": "application/json", "X-Internal-Secret": secret },
        body: JSON.stringify({ urls: part }),
        signal: AbortSignal.timeout(BACKEND_COLD_START_MS),
        cache: "no-store",
      });
      if (res.status !== 200) return null;
      const body = (await res.json().catch(() => null)) as { data?: { referenced?: unknown } } | null;
      const referenced = body?.data?.referenced;
      if (!Array.isArray(referenced) || !referenced.every((u) => typeof u === "string")) return null;
      referenced.forEach((u) => used.add(u));
    } catch {
      return null;
    }
  }
  return used;
}

/**
 * OPS-11: deletes bulletin images and (FEAT-31) task files that no record uses and that are older than a day. Vercel Cron calls it
 * once a day (vercel.json); the owner can call it too with the same secret. It deletes only when
 * UPLOAD_SWEEP_DELETE is "true", otherwise (or with ?dryRun=1) it only reports. CMS media in the same store is never
 * listed (other prefix). If the backend can't answer, nothing is deleted.
 */
export async function GET(req: NextRequest) {
  if (!authorized(req)) return noStoreJson({ status: "error", message: "Not found" }, 404);
  if (!blobConfigured()) return noStoreJson({ status: "error", message: "Storage is not set up." }, 503);

  const deleting = sweepDeletes(process.env.UPLOAD_SWEEP_DELETE, req.nextUrl.searchParams.get("dryRun"));
  const now = new Date();
  let blobs: SweepBlob[];
  try {
    blobs = await listUploads();
  } catch (error) {
    console.error("Upload sweep: list failed:", error instanceof Error ? error.name : "unknown");
    return noStoreJson({ status: "error", message: "Couldn't list storage." }, 502);
  }

  const host = thisStoreHost();
  const { candidates } = sweepCandidates(blobs, host, now);
  const used = candidates.length ? await recordedUrls(candidates.map((b) => b.url)) : new Set<string>();
  if (!used) {
    console.error("Upload sweep: backend check failed; nothing deleted");
    return noStoreJson({ status: "error", message: "Couldn't check records; nothing deleted." }, 502);
  }
  const plan = planSweep(blobs, used, host, now);
  const toDelete = deleting ? plan.strays.slice(0, MAX_DELETES_PER_RUN) : [];
  let deleted = 0;
  for (const part of chunk(toDelete, 100)) {
    try {
      await del(part.map((b) => b.url));
      deleted += part.length;
    } catch (error) {
      console.error("Upload sweep: delete failed:", error instanceof Error ? error.name : "unknown");
      break;
    }
  }

  const summary = {
    mode: deleting ? "delete" : "dry-run",
    scanned: blobs.length,
    recorded: plan.recorded,
    tooNew: plan.tooNew,
    ignored: plan.ignored,
    strays: plan.strays.length,
    strayBytes: plan.strays.reduce((n, b) => n + b.size, 0),
    deleted,
  };
  console.warn("Upload sweep:", JSON.stringify(summary));
  return noStoreJson(
    {
      status: "success",
      data: { ...summary, strayPaths: deleting ? undefined : plan.strays.slice(0, 50).map((b) => b.pathname) },
    },
    200
  );
}
