import { NextRequest, NextResponse } from "next/server";
import { del, head } from "@vercel/blob";
import { uploadsPath } from "@/app/api/paths";
import { imageSize } from "@/lib/bulletin/imageSize";
import { imageProblem, parseKind, uploadUrlProblem } from "@/lib/bulletin/uploadRules";
import { isSameOrigin } from "../auth/session";
import { backend, blobConfigured, fail, sessionUser, thisStoreHost } from "./server";

export const maxDuration = 60;

/** Enough of the file for the PNG header or the JPEG frame marker (EXIF can be large). */
const SNIFF_BYTES = 256 * 1024;

async function firstBytes(url: string): Promise<Uint8Array | null> {
  try {
    const res = await fetch(url, { headers: { Range: `bytes=0-${SNIFF_BYTES - 1}` }, cache: "no-store" });
    if (!res.ok) return null;
    const buf = new Uint8Array(await res.arrayBuffer());
    return buf.subarray(0, SNIFF_BYTES);
  } catch {
    return null;
  }
}

async function remove(url: string) {
  try {
    await del(url);
  } catch (error) {
    console.error("Upload cleanup failed:", error instanceof Error ? error.name : "unknown");
  }
}

/**
 * FEAT-16: records a sticker or background the browser just put into Vercel Blob. The file must be in this
 * user's folder of this store; its real type, size and pixel size are read from storage (never from the
 * browser), then the backend records it (it checks the count). Anything refused is deleted from storage.
 */
export async function POST(req: NextRequest) {
  if (!isSameOrigin(req)) return fail("Invalid request", 403);
  if (!blobConfigured()) return fail("Image uploads are not set up.", 503);
  const user = await sessionUser(req);
  if (!user) return fail("Please sign in again.", 401);

  let raw: { kind?: unknown; url?: unknown };
  try {
    raw = (await req.json()) as typeof raw;
  } catch {
    return fail("Invalid request", 400);
  }
  const kind = parseKind(raw?.kind);
  const url = typeof raw?.url === "string" ? raw.url : "";
  if (!kind || uploadUrlProblem(url, user.userId, thisStoreHost())) return fail("Invalid request", 400);

  let meta: { size: number; contentType: string };
  try {
    meta = await head(url);
  } catch {
    return fail("That image wasn't found. Try uploading it again.", 400);
  }
  const bytes = await firstBytes(url);
  const size = bytes ? imageSize(bytes) : null;
  const problem = !size
    ? "That file isn't a PNG or JPG image."
    : size.type !== meta.contentType
      ? "That file isn't the kind of image it says it is."
      : imageProblem(kind, { type: size.type, bytes: meta.size, width: size.width, height: size.height });
  if (problem || !size) {
    await remove(url);
    return fail(problem ?? "Invalid request", 400);
  }

  const res = await backend(req, user, uploadsPath(), {
    method: "POST",
    body: { kind, url, bytes: meta.size, width: size.width, height: size.height },
  });
  if (!res) {
    await remove(url);
    return fail("Couldn't add the image. Try again in a minute.", 502);
  }
  if (res.status < 200 || res.status >= 300) await remove(url);
  const out = NextResponse.json(res.json ?? { status: "error", message: "Couldn't add the image" }, { status: res.status });
  out.headers.set("Cache-Control", "no-store");
  return out;
}
