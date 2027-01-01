import { NextRequest } from "next/server";
import sharp from "sharp";
import { z } from "zod";
import { FILE_LIMITS } from "@/app/contracts/files";
import { myFilesPath } from "@/app/api/paths";
import { cleanName, isImage, mimeOf } from "@/lib/files";
import { SNIFF_BYTES, looksLike } from "@/lib/fileSniff";
import { isSameOrigin, noStoreJson } from "../auth/session";
import { backend, fail, sessionUser } from "../uploads/server";
import { NOT_SET_UP, firstBytes, inMyFolder, removeFile, storeMode, storedSize, wholeFile } from "./server";

export const maxDuration = 60;

const Body = z.object({
  id: z.uuid(),
  task_id: z.string().min(1).max(100),
  name: z.string().min(1).max(FILE_LIMITS.nameMax),
  url: z.string().min(1).max(500),
  in_comment: z.boolean().optional(),
});

/** How big the picture is as it is seen (a phone's photo is often stored on its side); null when it can't be read. */
async function pictureSize(url: string): Promise<{ width: number; height: number } | null> {
  try {
    const all = await wholeFile(url);
    if (!all) return null;
    const { width, height, orientation } = await sharp(all).metadata();
    return (orientation ?? 1) >= 5 ? { width: height, height: width } : { width, height };
  } catch {
    return null;
  }
}

/**
 * FEAT-31: puts a file the browser just stored on its task. It must be in this user's own folder of this store, and its
 * size and kind are read from storage, never from the browser. What is refused is deleted there.
 */
export async function POST(req: NextRequest) {
  if (!isSameOrigin(req)) return fail("Invalid request", 403);
  if (!storeMode()) return fail(NOT_SET_UP, 503);
  const user = await sessionUser(req);
  if (!user) return fail("Please sign in again.", 401);
  const parsed = Body.safeParse(await req.json().catch(() => null));
  if (!parsed.success || !inMyFolder(parsed.data.url, user.userId)) return fail("Invalid request", 400);
  const { url, id, task_id, in_comment } = parsed.data;
  const name = cleanName(parsed.data.name);
  const mime = mimeOf(name);
  const refuse = async (message: string) => {
    await removeFile(url);
    return fail(message, 400);
  };
  if (!mime) return refuse("This type can't be added.");

  const bytes = await storedSize(url);
  if (bytes === null) return fail("That file wasn't found. Try uploading it again.", 400);
  if (bytes > FILE_LIMITS.maxBytes || bytes < 1) return refuse("Files can be up to 25 MB.");
  const head = await firstBytes(url, SNIFF_BYTES);
  if (!head) return fail("Couldn't read the file. Try again in a minute.", 502);
  if (!looksLike(mime, head)) return refuse("This file isn't what its name says it is.");
  const size = isImage(mime) ? await pictureSize(url) : null;
  if (isImage(mime) && !size) return refuse("This image can't be opened.");

  const res = await backend(req, user, myFilesPath(), {
    method: "POST",
    body: { id, task_id, name, mime, bytes, url, in_comment: in_comment ?? false, ...(size ?? {}) },
  });
  // No answer: it may be on the task, so the bytes stay. Sent again, it is the same file; else the daily sweep takes them.
  if (!res) return fail("Couldn't add the file. Try again in a minute.", 502);
  if (res.status >= 400 && res.status < 500 && res.status !== 401 && res.status !== 429) await removeFile(url);
  return noStoreJson((res.json as object | null) ?? { status: "error", message: "Couldn't add the file" }, res.status);
}
