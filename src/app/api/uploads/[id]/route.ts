import { NextRequest, NextResponse } from "next/server";
import { del } from "@vercel/blob";
import { uploadPath } from "@/app/api/paths";
import { DeletedUploadSchema } from "@/app/contracts/bulletin";
import { uploadUrlProblem } from "@/lib/bulletin/uploadRules";
import { isSameOrigin } from "../../auth/session";
import { backend, blobConfigured, fail, sessionUser, thisStoreHost } from "../server";

export const maxDuration = 60;

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * FEAT-16: deletes one of my images. The backend removes the record (and takes it off my layout) and answers
 * its address; then the file goes from storage, only if it is in my own folder of this store.
 */
export async function DELETE(req: NextRequest, ctx: { params: Promise<{ id: string }> }) {
  if (!isSameOrigin(req)) return fail("Invalid request", 403);
  const user = await sessionUser(req);
  if (!user) return fail("Please sign in again.", 401);
  const { id } = await ctx.params;
  if (!UUID.test(id)) return fail("Upload not found.", 404);

  const res = await backend(req, user, uploadPath(id), { method: "DELETE" });
  if (!res) return fail("Couldn't delete the image. Try again in a minute.", 502);
  if (res.status >= 200 && res.status < 300 && blobConfigured()) {
    const parsed = DeletedUploadSchema.safeParse((res.json as { data?: unknown } | null)?.data);
    if (parsed.success && !uploadUrlProblem(parsed.data.url, user.userId, thisStoreHost())) {
      try {
        await del(parsed.data.url);
      } catch (error) {
        console.error("Upload file delete failed:", error instanceof Error ? error.name : "unknown");
      }
    }
  }
  const out = NextResponse.json(res.json ?? { status: "error", message: "Couldn't delete the image" }, { status: res.status });
  out.headers.set("Cache-Control", "no-store");
  return out;
}
