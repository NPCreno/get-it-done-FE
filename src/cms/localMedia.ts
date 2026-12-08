import { readFile } from "node:fs/promises";
import path from "node:path";

/**
 * CMS-01: local uploads (no Vercel Blob token: development only). Payload's own file route checks read access, which
 * is editors only, so the public pages and next/image read the same files through `/cms-media/<file>` instead.
 * Uploaded images are public by nature (Blob URLs are public too). Only a plain file name with an image extension
 * is served, from the `media/` folder only.
 */
const TYPES: Record<string, string> = { ".webp": "image/webp", ".png": "image/png", ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".avif": "image/avif" };

export function localMediaType(file: string): string | null {
  if (!/^[A-Za-z0-9][A-Za-z0-9._-]{0,200}$/.test(file) || file.includes("..")) return null;
  return TYPES[path.extname(file).toLowerCase()] ?? null;
}

export async function serveLocalMedia(file: string, { enabled, dir = path.resolve(process.cwd(), "media") }: { enabled: boolean; dir?: string }): Promise<Response> {
  const type = enabled ? localMediaType(file) : null;
  if (!type) return new Response("Not found", { status: 404 });
  try {
    const body = await readFile(path.join(dir, file));
    return new Response(new Uint8Array(body), { headers: { "content-type": type, "cache-control": "public, max-age=3600", "x-content-type-options": "nosniff" } });
  } catch {
    return new Response("Not found", { status: 404 });
  }
}
