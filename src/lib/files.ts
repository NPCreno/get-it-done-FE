import { FILE_LIMITS, FILE_TYPES } from "@/app/contracts/files";

export * from "./fileLine";

/** FEAT-31: what a file is called, how big it reads, and which ones can be added. Pure. */

const TYPES: Record<string, string> = FILE_TYPES;
const ext = (name: string) => /\.([a-z0-9]{1,8})$/i.exec(name)?.[1].toLowerCase() ?? "";
/** By the end of its name; the browser's own guess is not asked (Windows often has none for CSV). */
export const mimeOf = (name: string): string | null => TYPES[ext(name)] ?? null;
export const isImage = (mime: string) => mime.startsWith("image/");
export const ACCEPT = Object.keys(FILE_TYPES)
  .map((e) => `.${e}`)
  .join(",");
export const ACCEPT_IMAGES = "image/jpeg,image/png,image/webp,image/gif";

/** "PDF", "DOC", "XLS"…: in the square, and first in the line under the name. */
export function badge(name: string, mime: string): string {
  const e = ext(name) || Object.keys(TYPES).find((k) => TYPES[k] === mime) || "";
  return { docx: "DOC", xlsx: "XLS", pptx: "PPT", jpeg: "JPG" }[e] ?? (e ? e.toUpperCase() : "FILE");
}

const shown = (n: number) => (n < 10 ? String(Math.round(n * 10) / 10) : String(Math.round(n)));
/** "640 KB", "2.4 MB", "1.3 GB" */
export function sizeText(bytes: number): string {
  if (bytes < 1024) return `${bytes} ${bytes === 1 ? "byte" : "bytes"}`;
  const kb = bytes / 1024;
  if (kb < 999.5) return `${shown(kb)} KB`;
  const mb = kb / 1024;
  return mb < 999.5 ? `${shown(mb)} MB` : `${shown(mb / 1024)} GB`;
}
const spoken = (bytes: number) => sizeText(bytes).replace("KB", "kilobytes").replace("MB", "megabytes").replace("GB", "gigabytes");

/** "pricing-desktop.png, image, 2.4 megabytes, added by Sam" */
export const fileSays = (f: { name: string; mime: string; bytes: number }, by?: string | null) =>
  [f.name, isImage(f.mime) ? "image" : "file", spoken(f.bytes), by ? `added by ${by}` : ""].filter(Boolean).join(", ");

export interface Rejected {
  name: string;
  /** After the name. */
  why: string;
}

const PROGRAMS = new Set(["exe", "msi", "bat", "cmd", "com", "scr", "ps1", "sh", "app", "dmg", "pkg", "deb", "rpm", "apk", "jar", "js", "vbs", "html", "htm", "svg"]);
const WORK = "Images, PDF, Office files, text and CSV work.";

/** Sorts out what was picked: what can go, and why the rest can't. `room`: places left on the task. */
export function sortFiles<T extends { name: string; size: number }>(picked: readonly T[], room: number, most: number = FILE_LIMITS.perTask): { ok: T[]; no: Rejected[] } {
  const ok: T[] = [];
  const no: Rejected[] = [];
  for (const f of picked) {
    const e = ext(f.name);
    if (!mimeOf(f.name)) no.push({ name: f.name, why: PROGRAMS.has(e) ? `: programs can't be added. ${WORK}` : `: this type can't be added. ${WORK}` });
    else if (f.size > FILE_LIMITS.maxBytes) no.push({ name: f.name, why: ` is ${sizeText(f.size)}. Files can be up to ${sizeText(FILE_LIMITS.maxBytes)}.` });
    else if (f.size === 0) no.push({ name: f.name, why: " is empty." });
    else if (ok.length >= room) no.push({ name: f.name, why: most === FILE_LIMITS.perTask ? `: a task can have up to ${most} files.` : `: a comment can have up to ${most} files.` });
    else ok.push(f);
  }
  return { ok, no };
}

/** A name that can be stored: no control characters, and not too long (its end stays). */
export function cleanName(name: string): string {
  // eslint-disable-next-line no-control-regex -- control characters are what is taken out
  const s = name.replace(/[\u0000-\u001f\u007f]/g, "").replace(/[\\/]/g, "-").trim() || "file";
  if (s.length <= FILE_LIMITS.nameMax) return s;
  const e = ext(s);
  return `${s.slice(0, FILE_LIMITS.nameMax - e.length - 1)}${e ? `.${e}` : ""}`;
}

/** A pasted screenshot is "image.png" every time: the time tells them apart. */
export function pastedName(name: string, now: Date): string {
  const m = /^image\.(png|jpe?g|webp|gif)$/i.exec(name);
  if (!m) return name;
  const p = (n: number) => String(n).padStart(2, "0");
  return `pasted-${now.getFullYear()}-${p(now.getMonth() + 1)}-${p(now.getDate())}-${p(now.getHours())}${p(now.getMinutes())}${p(now.getSeconds())}.${m[1].toLowerCase()}`;
}
