import { NextRequest, NextResponse } from "next/server";
import sharp, { type Sharp } from "sharp";
import { FileSourceSchema } from "@/app/contracts/files";
import { taskFileSourcePath } from "@/app/api/paths";
import { isImage } from "@/lib/files";
import { backend, fail, sessionUser } from "../../uploads/server";
import { openFile, wholeFile } from "../server";

export const maxDuration = 60;

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** `thumb` is drawn at 64 × 48 at most, `text` as wide as the description's column; both for sharp screens. */
const SMALLER = {
  thumb: (s: Sharp) => s.resize(192, 144, { fit: "cover" }),
  text: (s: Sharp) => s.resize(1280, 2560, { fit: "inside", withoutEnlargement: true }),
};

/**
 * FEAT-31: reads one file, for someone who may see it (the backend decides each time). The address in storage is never
 * given out. Images and PDFs open in the browser; anything else is a download.
 */
export async function GET(req: NextRequest, ctx: { params: Promise<{ id: string }> }) {
  const user = await sessionUser(req);
  if (!user) return fail("Please sign in again.", 401);
  const { id } = await ctx.params;
  if (!UUID.test(id)) return fail("File not found.", 404);
  const res = await backend(req, user, taskFileSourcePath(id), { method: "GET" });
  if (!res) return fail("Couldn't open the file. Try again in a minute.", 502);
  const source = FileSourceSchema.safeParse((res.json as { data?: unknown } | null)?.data);
  if (res.status !== 200 || !source.success) return fail("File not found.", 404);

  const { name, mime, bytes, url } = source.data;
  const asked = req.nextUrl.searchParams.get("size");
  const size = isImage(mime) && (asked === "thumb" || asked === "text") ? asked : null;
  const download = req.nextUrl.searchParams.has("download") || !(isImage(mime) || mime === "application/pdf");
  const headers = new Headers({
    "Content-Type": size ? "image/webp" : mime.startsWith("text/") ? `${mime}; charset=utf-8` : mime,
    "X-Content-Type-Options": "nosniff",
    "Cross-Origin-Resource-Policy": "same-origin",
    "Cache-Control": "private, max-age=3600",
    ETag: `"${id}${size ? `-${size}` : ""}"`,
    "Content-Disposition": `${download ? "attachment" : "inline"}; filename="${name.replace(/[^\x20-\x7e]|["\\%]/g, "_")}"; filename*=UTF-8''${encodeURIComponent(name).replace(/['()*]/g, (c) => `%${c.charCodeAt(0).toString(16).toUpperCase()}`)}`,
  });
  if (req.headers.get("if-none-match") === headers.get("ETag")) return new NextResponse(null, { status: 304, headers });

  if (size) {
    try {
      const all = await wholeFile(url);
      if (!all) return fail("File not found.", 404);
      // Turned the way the camera meant it. A moving picture gives its first frame.
      const small = await SMALLER[size](sharp(all).rotate()).webp({ quality: 82 }).toBuffer();
      headers.set("Content-Length", String(small.length));
      return new NextResponse(new Uint8Array(small), { headers });
    } catch (error) {
      console.error("File resize failed:", error instanceof Error ? error.name : "unknown");
      return fail("Couldn't open the image.", 500);
    }
  }
  const body = await openFile(url);
  if (!body) return fail("File not found.", 404);
  headers.set("Content-Length", String(bytes));
  return new NextResponse(body, { headers });
}
