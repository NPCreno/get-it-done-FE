import { NextRequest, NextResponse } from "next/server";
import { handleUpload, type HandleUploadBody } from "@vercel/blob/client";
import { UPLOAD_LIMITS, UploadListSchema } from "@/app/contracts/bulletin";
import { uploadsPath } from "@/app/api/paths";
import { kindFromPayload, uploadFolder } from "@/lib/bulletin/uploadRules";
import { isSameOrigin } from "../../auth/session";
import { backend, blobConfigured, fail, sessionUser } from "../server";

export const maxDuration = 60;

/**
 * FEAT-16: a one-time token for the browser to put one sticker or background into Vercel Blob (the file goes
 * straight to storage, so a 5 MB background never passes through this function). Only into the user's own
 * folder, only PNG/JPEG within the kind's size, and only while they are under the kind's count. The file is
 * not theirs until `POST /api/uploads` checks and records it.
 */
export async function POST(req: NextRequest) {
  if (!isSameOrigin(req)) return fail("Invalid request", 403);
  if (!blobConfigured()) return fail("Image uploads are not set up.", 503);
  const user = await sessionUser(req);
  if (!user) return fail("Please sign in again.", 401);

  let body: HandleUploadBody;
  try {
    body = (await req.json()) as HandleUploadBody;
  } catch {
    return fail("Invalid request", 400);
  }
  // Only the token step: there is no upload-completed callback here.
  if (body?.type !== "blob.generate-client-token") return fail("Invalid request", 400);

  const kind = kindFromPayload(body.payload?.clientPayload ?? null);
  if (!kind) return fail("Invalid request", 400);

  const list = await backend(req, user, uploadsPath(), { method: "GET" });
  const uploads = UploadListSchema.safeParse((list?.json as { data?: unknown } | null)?.data);
  if (!list || list.status !== 200 || !uploads.success) return fail("Couldn't check your images. Try again in a minute.", 502);
  if (uploads.data.filter((u) => u.kind === kind).length >= UPLOAD_LIMITS[kind].count) {
    return fail("You have reached the limit for this kind of image. Delete one first.", 400);
  }

  try {
    const json = await handleUpload({
      body,
      request: req,
      onBeforeGenerateToken: async (pathname, clientPayload) => {
        const folder = uploadFolder(user.userId);
        if (!pathname.startsWith(folder) || pathname.length <= folder.length || pathname.includes("..")) {
          throw new Error("folder");
        }
        if (kindFromPayload(clientPayload) !== kind) throw new Error("kind");
        return {
          allowedContentTypes: [...UPLOAD_LIMITS[kind].types],
          maximumSizeInBytes: UPLOAD_LIMITS[kind].bytes,
          addRandomSuffix: true,
          validUntil: Date.now() + 10 * 60_000,
        };
      },
    });
    const res = NextResponse.json(json);
    res.headers.set("Cache-Control", "no-store");
    return res;
  } catch {
    return fail("Couldn't start the upload.", 400);
  }
}
