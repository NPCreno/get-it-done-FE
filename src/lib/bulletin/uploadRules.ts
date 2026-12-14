import { UPLOAD_HOST_SUFFIX, UPLOAD_LIMITS, UPLOAD_PATH_PREFIX, type UploadKind } from "@/app/contracts/bulletin";

/**
 * FEAT-16 uploads, pure. The same checks the backend makes on an image's address, plus the store's own host
 * when it is known (`BLOB_STORE_ID`), so nobody can record a file from another store.
 */
export function storeHost(storeId: string | undefined): string | null {
  if (!storeId) return null;
  const id = storeId.replace(/^store_/, "").toLowerCase();
  return /^[a-z0-9]+$/.test(id) ? `${id}${UPLOAD_HOST_SUFFIX}` : null;
}

/** Null when `url` is a file in this user's own bulletin folder; otherwise why not. */
export function uploadUrlProblem(url: string, userId: string, host: string | null): string | null {
  let u: URL;
  try {
    u = new URL(url);
  } catch {
    return "not a URL";
  }
  if (u.protocol !== "https:" || u.username || u.password || u.port) return "not a plain https URL";
  if (!u.hostname.endsWith(UPLOAD_HOST_SUFFIX)) return "not a storage URL";
  if (host && u.hostname !== host) return "another store";
  if (u.search || u.hash) return "query or hash";
  const folder = `/${UPLOAD_PATH_PREFIX}/${userId}/`;
  if (!u.pathname.startsWith(folder) || u.pathname.length <= folder.length) return "another folder";
  if (u.pathname.includes("..") || url.includes("..")) return "dot segments";
  return null;
}

/** The pathname a client upload must use (the folder of this user). */
export const uploadFolder = (userId: string) => `${UPLOAD_PATH_PREFIX}/${userId}/`;

export function parseKind(raw: unknown): UploadKind | null {
  return raw === "sticker" || raw === "background" ? raw : null;
}

/** The kind from the upload's client payload (`{"kind":"sticker"}`). */
export function kindFromPayload(payload: string | null): UploadKind | null {
  if (!payload) return null;
  try {
    return parseKind((JSON.parse(payload) as { kind?: unknown }).kind);
  } catch {
    return null;
  }
}

/** Null when a file of this type, size and pixel size fits the kind; otherwise the message to show. */
export function imageProblem(
  kind: UploadKind,
  file: { type: string; bytes: number; width?: number; height?: number }
): string | null {
  const l = UPLOAD_LIMITS[kind];
  if (!l.types.includes(file.type)) return kind === "sticker" ? "Stickers must be PNG files." : "Backgrounds must be JPG or PNG files.";
  if (file.bytes > l.bytes) return kind === "sticker" ? "Stickers can be up to 1 MB." : "Backgrounds can be up to 5 MB.";
  if (file.bytes <= 0) return "That file is empty.";
  if (file.width !== undefined && file.height !== undefined && (file.width > l.pixels || file.height > l.pixels)) {
    return `Images can be up to ${l.pixels} pixels wide and tall.`;
  }
  return null;
}
