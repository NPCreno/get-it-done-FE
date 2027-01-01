import type { FileSummary } from "@/app/contracts/fileRows";

/** FEAT-31: the little every page with tasks needs of files: how many, where to read them, and their line in a text. Pure. */

export const filesText = (n: number) => `${n} ${n === 1 ? "file" : "files"}`;

/** "3 files, 2 images" */
export const summarySays = (s: FileSummary) => `${filesText(s.count)}${s.images ? `, ${s.images} ${s.images === 1 ? "image" : "images"}` : ""}`;

// ------------------------------------------------------------------ where it is read

export type FileSize = "thumb" | "text" | "full";
/** Through the website, which checks who asks. `text`: as wide as a description needs it. */
export const fileHref = (id: string, size: FileSize = "full") => `/api/files/${id}${size === "full" ? "" : `?size=${size}`}`;
export const downloadHref = (id: string) => `/api/files/${id}?download=1`;

// ------------------------------------------------------------------ its line in a description

const UUID = "[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}";
/** `![words](file:UUID)` or `![words](file:UUID "small")`, alone on its line. */
export const FILE_LINE = new RegExp(`^!\\[((?:[^\\[\\]\\\\]|\\\\.)*)\\]\\(file:(${UUID})(?: "(small)")?\\)\\s*$`, "i");
export const writeFileLine = (f: { id: string; alt: string; small: boolean }) =>
  `![${f.alt.replace(/\s+/g, " ").replace(/[[\]\\]/g, "\\$&")}](file:${f.id}${f.small ? ' "small"' : ""})`;
export function readFileLine(line: string): { id: string; alt: string; small: boolean } | null {
  const m = FILE_LINE.exec(line);
  return m && { alt: m[1].replace(/\\(.)/g, "$1"), id: m[2].toLowerCase(), small: m[3] !== undefined };
}
/** The files a description names, in order. */
export const fileIdsIn = (text: string): string[] => [...new Set(text.split("\n").flatMap((l) => readFileLine(l)?.id ?? []))];
/** The same text with a line for each of these at its end. */
export const withFileLines = (text: string, files: readonly { id: string; name: string }[]): string =>
  files.length ? [...(text ? [text] : []), ...files.map((f) => writeFileLine({ id: f.id, alt: f.name, small: false }))].join("\n") : text;
