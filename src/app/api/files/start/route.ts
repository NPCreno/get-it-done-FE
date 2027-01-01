import { NextRequest } from "next/server";
import { generateClientTokenFromReadWriteToken } from "@vercel/blob/client";
import { z } from "zod";
import { FILE_LIMITS, FILE_MESSAGES, TaskFilesSchema } from "@/app/contracts/files";
import { taskFilesPath } from "@/app/api/paths";
import { mimeOf } from "@/lib/files";
import { isSameOrigin, noStoreJson } from "../../auth/session";
import { backend, fail, sessionUser } from "../../uploads/server";
import { NOT_SET_UP, folderOf, storeMode } from "../server";

export const maxDuration = 60;

const Body = z.object({
  task_id: z.string().min(1).max(100),
  name: z.string().min(1).max(FILE_LIMITS.nameMax),
  bytes: z.number().int().min(1).max(FILE_LIMITS.maxBytes),
});

/**
 * FEAT-31: where the browser may put one file: a one-time token for its own folder of Vercel Blob (the bytes never pass
 * through here), or on a computer without Blob, this website. Only for a task the user may use, with room for it.
 * The file isn't on the task until `POST /api/files` has checked it.
 */
export async function POST(req: NextRequest) {
  if (!isSameOrigin(req)) return fail("Invalid request", 403);
  const mode = storeMode();
  if (!mode) return fail(NOT_SET_UP, 503);
  const user = await sessionUser(req);
  if (!user) return fail("Please sign in again.", 401);
  const body = Body.safeParse(await req.json().catch(() => null));
  const mime = body.success ? mimeOf(body.data.name) : null;
  if (!body.success || !mime) return fail("Invalid request", 400);

  const res = await backend(req, user, taskFilesPath(body.data.task_id), { method: "GET" });
  if (!res) return fail("Couldn't check the task. Try again in a minute.", 502);
  const now = TaskFilesSchema.safeParse((res.json as { data?: unknown } | null)?.data);
  if (res.status !== 200 || !now.success) return fail("Couldn't open the task.", res.status === 200 ? 502 : res.status);
  const { files, storage } = now.data;
  if (files.length >= FILE_LIMITS.perTask) return fail(FILE_MESSAGES.taskFull, 400);
  if (storage.used + body.data.bytes > storage.limit) return fail(FILE_MESSAGES.storageFull, 400);

  const ext = body.data.name.slice(body.data.name.lastIndexOf(".") + 1).toLowerCase();
  if (mode === "local") return noStoreJson({ status: "success", data: { mode, pathname: `/api/files/local?ext=${ext}` } }, 200);
  try {
    // Not the file's own name: the address says nothing about it.
    const pathname = `${folderOf(user.userId)}${crypto.randomUUID()}.${ext}`;
    const token = await generateClientTokenFromReadWriteToken({
      pathname,
      allowedContentTypes: [mime],
      maximumSizeInBytes: body.data.bytes,
      addRandomSuffix: true,
      validUntil: Date.now() + 15 * 60_000,
    });
    return noStoreJson({ status: "success", data: { mode, pathname, token } }, 200);
  } catch {
    return fail("Couldn't start the upload.", 502);
  }
}
