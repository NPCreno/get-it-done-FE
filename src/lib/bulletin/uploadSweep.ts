import { UPLOAD_PATH_PREFIX, UPLOAD_SWEEP } from "@/app/contracts/bulletin";
import { FILE_PATH_PREFIX } from "@/app/contracts/files";

/**
 * OPS-11 storage sweep, pure. A file in the bulletin's or the tasks' folder that no record uses is a stray: an upload the
 * browser put into Blob but never recorded (tab closed, a refused record whose cleanup failed), an image whose
 * delete reached the record but not the file, or a file of an account the backend purged. Strays older than the
 * grace period are deleted; younger ones may still be on their way to being recorded (a client token lasts 10 min).
 */
export interface SweepBlob {
  url: string;
  pathname: string;
  size: number;
  uploadedAt: Date;
}

export interface SweepPlan {
  /** Old enough, in a user's bulletin folder of this store, and not recorded. */
  strays: SweepBlob[];
  recorded: number;
  tooNew: number;
  /** Not a file in a user's folder of this store: never touched. */
  ignored: number;
}

/** The folders it looks in: the bulletin's images, and (FEAT-31) the files of tasks. */
export const SWEPT: readonly string[] = [UPLOAD_PATH_PREFIX, FILE_PATH_PREFIX];
export const GRACE_MS = UPLOAD_SWEEP.graceHours * 3_600_000;
/** At most this many files are deleted in one run; the next run takes the rest. */
export const MAX_DELETES_PER_RUN = 500;

/** `bulletin/<user>/<file>` or `tasks/<user>/<file>` on this store's host (when known), nothing else. */
export function isSweptFile(blob: Pick<SweepBlob, "url" | "pathname">, host: string | null): boolean {
  const parts = blob.pathname.split("/");
  if (parts.length !== 3 || !SWEPT.includes(parts[0]) || !parts[1] || !parts[2]) return false;
  if (blob.pathname.includes("..")) return false;
  let u: URL;
  try {
    u = new URL(blob.url);
  } catch {
    return false;
  }
  if (u.protocol !== "https:") return false;
  if (host && u.hostname !== host) return false;
  return u.pathname === `/${blob.pathname}`;
}

/** The files old enough to ask the backend about (in a user's folder, past the grace period). */
export function sweepCandidates(blobs: SweepBlob[], host: string | null, now: Date, graceMs = GRACE_MS) {
  const cutoff = now.getTime() - graceMs;
  const candidates: SweepBlob[] = [];
  let tooNew = 0;
  let ignored = 0;
  for (const b of blobs) {
    if (!isSweptFile(b, host)) ignored += 1;
    else if (!(b.uploadedAt instanceof Date) || Number.isNaN(b.uploadedAt.getTime()) || b.uploadedAt.getTime() > cutoff) tooNew += 1;
    else candidates.push(b);
  }
  return { candidates, tooNew, ignored };
}

/** Splits the candidates by the backend's answer: anything it did not name as recorded is a stray. */
export function planSweep(blobs: SweepBlob[], referenced: Iterable<string>, host: string | null, now: Date, graceMs = GRACE_MS): SweepPlan {
  const { candidates, tooNew, ignored } = sweepCandidates(blobs, host, now, graceMs);
  const used = new Set(referenced);
  const strays = candidates.filter((b) => !used.has(b.url));
  return { strays, recorded: candidates.length - strays.length, tooNew, ignored };
}

export function chunk<T>(items: T[], size: number): T[][] {
  const out: T[][] = [];
  for (let i = 0; i < items.length; i += size) out.push(items.slice(i, i + size));
  return out;
}

/** Deleting happens only when the setting says so and the caller didn't ask for a dry run. */
export function sweepDeletes(setting: string | undefined, dryRunParam: string | null): boolean {
  return setting === "true" && dryRunParam !== "1";
}
