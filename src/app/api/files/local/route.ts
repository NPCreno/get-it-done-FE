import { NextRequest } from "next/server";
import { FILE_LIMITS } from "@/app/contracts/files";
import { mimeOf } from "@/lib/files";
import { isSameOrigin, noStoreJson } from "../../auth/session";
import { fail, sessionUser } from "../../uploads/server";
import { storeMode, writeLocal } from "../server";

/** FEAT-31: takes an upload on a computer without Vercel Blob. Anywhere else there is no such address. */
export async function PUT(req: NextRequest) {
  if (storeMode() !== "local") return fail("Not found", 404);
  if (!isSameOrigin(req)) return fail("Invalid request", 403);
  const user = await sessionUser(req);
  if (!user) return fail("Please sign in again.", 401);
  const ext = req.nextUrl.searchParams.get("ext") ?? "";
  if (!mimeOf(`x.${ext}`) || !req.body || Number(req.headers.get("content-length") ?? 0) > FILE_LIMITS.maxBytes) return fail("Invalid request", 400);
  const url = await writeLocal(user.userId, ext, req.body);
  return url ? noStoreJson({ status: "success", data: { url } }, 200) : fail("Couldn't store the file.", 400);
}
