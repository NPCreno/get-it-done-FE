import { createReadStream, createWriteStream } from "node:fs";
import { mkdir, open, rm, stat } from "node:fs/promises";
import path from "node:path";
import { Readable, Transform } from "node:stream";
import { pipeline } from "node:stream/promises";
import { del, head } from "@vercel/blob";
import { FILE_LIMITS, FILE_PATH_PREFIX } from "@/app/contracts/files";
import { storeHost } from "@/lib/bulletin/uploadRules";
import { UPLOAD_HOST_SUFFIX } from "@/app/contracts/bulletin";
import { blobConfigured } from "../uploads/server";

/**
 * FEAT-31: where the bytes of a task's files are. Vercel Blob when it is set up. A computer without it keeps them in
 * `.files/` (not in git), so files work there too; never on Vercel, whose disk doesn't last.
 */
export type StoreMode = "blob" | "local";
export const storeMode = (): StoreMode | null => (blobConfigured() ? "blob" : process.env.VERCEL ? null : "local");

export const NOT_SET_UP = "Files are not set up here.";
export const folderOf = (userId: string) => `${FILE_PATH_PREFIX}/${encodeURIComponent(userId)}/`;

const LOCAL = "local://files/";
const localRoot = () => path.join(/* turbopackIgnore: true */ process.cwd(), ".files");
const NAME = /^[0-9a-f-]{36}\.[a-z0-9]{1,8}$/;

/** The path on disk of `local://files/tasks/<user>/<name>`, or null when it is anything else. */
function localPath(url: string): string | null {
  if (!url.startsWith(LOCAL) || storeMode() !== "local") return null;
  const parts = url.slice(LOCAL.length).split("/");
  if (parts.length !== 3 || parts[0] !== FILE_PATH_PREFIX || !/^[\w%.-]+$/.test(parts[1]) || /^\.+$/.test(parts[1]) || !NAME.test(parts[2])) return null;
  return path.join(localRoot(), ...parts);
}

/** In this user's folder of this store. */
export function inMyFolder(url: string, userId: string): boolean {
  if (localPath(url)) return url.startsWith(LOCAL + folderOf(userId));
  return isOurBlob(url) && new URL(url).pathname.startsWith(`/${folderOf(userId)}`);
}

function isOurBlob(url: string): boolean {
  if (storeMode() !== "blob" || url.includes("..")) return false;
  try {
    const u = new URL(url);
    const host = storeHost(process.env.BLOB_STORE_ID);
    return (
      u.protocol === "https:" &&
      !u.username && !u.password && !u.port && !u.search && !u.hash &&
      (host ? u.hostname === host : u.hostname.endsWith(UPLOAD_HOST_SUFFIX)) &&
      u.pathname.startsWith(`/${FILE_PATH_PREFIX}/`)
    );
  } catch {
    return false;
  }
}

/** The size in storage, or null when it isn't there. */
export async function storedSize(url: string): Promise<number | null> {
  try {
    const p = localPath(url);
    return p ? (await stat(p)).size : isOurBlob(url) ? (await head(url)).size : null;
  } catch {
    return null;
  }
}

/** The first `n` bytes. */
export async function firstBytes(url: string, n: number): Promise<Uint8Array | null> {
  try {
    const p = localPath(url);
    if (p) {
      const f = await open(p);
      try {
        const { buffer, bytesRead } = await f.read(Buffer.alloc(n), 0, n, 0);
        return buffer.subarray(0, bytesRead);
      } finally {
        await f.close();
      }
    }
    if (!isOurBlob(url)) return null;
    const res = await fetch(url, { headers: { Range: `bytes=0-${n - 1}` }, cache: "no-store" });
    return res.ok ? new Uint8Array(await res.arrayBuffer()).subarray(0, n) : null;
  } catch {
    return null;
  }
}

/** The whole file, as it is read. */
export async function openFile(url: string): Promise<ReadableStream<Uint8Array> | null> {
  const p = localPath(url);
  if (p) {
    try {
      await stat(p);
      return Readable.toWeb(createReadStream(p)) as ReadableStream<Uint8Array>;
    } catch {
      return null;
    }
  }
  if (!isOurBlob(url)) return null;
  const res = await fetch(url, { cache: "no-store" }).catch(() => null);
  return res?.ok ? res.body : null;
}

export async function wholeFile(url: string): Promise<Buffer | null> {
  const s = await openFile(url);
  return s && Buffer.from(await new Response(s).arrayBuffer());
}

export async function removeFile(url: string): Promise<void> {
  try {
    const p = localPath(url);
    if (p) await rm(p, { force: true });
    else if (isOurBlob(url)) await del(url);
  } catch (error) {
    console.error("File cleanup failed:", error instanceof Error ? error.name : "unknown");
  }
}

/** Writes an upload to disk; null when it is too big or broke off. */
export async function writeLocal(userId: string, ext: string, body: ReadableStream<Uint8Array>): Promise<string | null> {
  const url = `${LOCAL}${folderOf(userId)}${crypto.randomUUID()}.${ext}`;
  const p = localPath(url);
  if (!p) return null;
  let size = 0;
  const limit = new Transform({
    transform(chunk: Buffer, _enc, next) {
      size += chunk.length;
      next(size > FILE_LIMITS.maxBytes ? new Error("too big") : null, chunk);
    },
  });
  try {
    await mkdir(path.dirname(p), { recursive: true });
    await pipeline(Readable.fromWeb(body as Parameters<typeof Readable.fromWeb>[0]), limit, createWriteStream(p));
    return url;
  } catch {
    await rm(p, { force: true });
    return null;
  }
}
