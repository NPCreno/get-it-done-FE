import type { TaskFile } from "@/app/contracts/files";
import { FILE_LIMITS, FILE_MESSAGES } from "@/app/contracts/files";
import { addTaskFile, startFile } from "@/app/api/fileRequests";
import { cleanName, isImage, mimeOf } from "./files";
import { wakeFiles } from "./filesPanel";

/**
 * FEAT-31: files on their way. One list for the app, so they go on when the task they are for is closed. A file has its
 * id from the start: its place in the description is there before it is.
 */
export interface Upload {
  id: string;
  taskId: string;
  /** For the pill and the way back to the task. */
  task: { title: string; project_id?: string | null; template_id?: string | null };
  /** It waits in the comment box. */
  inComment: boolean;
  name: string;
  mime: string;
  bytes: number;
  width: number | null;
  height: number | null;
  state: "waiting" | "sending" | "failed";
  /** 0 to 1 */
  progress: number;
  /** Why it failed, in words. */
  error: string | null;
  /** When its bytes started to go. */
  since: number;
}

interface Job {
  file: File;
  /** The bytes are stored already: only the last step is left. */
  url?: string;
  stop: AbortController;
  onDone: (file: TaskFile) => void;
}

const AT_ONCE = 3;
const NONE: readonly Upload[] = [];
let list: readonly Upload[] = NONE;
let owner = "";
const jobs = new Map<string, Job>();
/** What an image looked like here, so it doesn't blink when it is there. */
const previews = new Map<string, string>();
const arrived = new Map<string, TaskFile>();
/** The tasks on the screen: what goes on there is said there, not at the foot of the page. */
const shown = new Map<string, number>();
/** How many got there since a task last had nothing on its way. */
const landed = new Map<string, number>();
const listeners = new Set<() => void>();
let said = "";

const tell = () => listeners.forEach((l) => l());
const patch = (id: string, by: Partial<Upload>) => {
  list = list.map((u) => (u.id === id ? { ...u, ...by } : u));
  tell();
};
const say = (words: string) => {
  said = words;
};

export const uploads = {
  subscribe: (cb: () => void) => {
    listeners.add(cb);
    return () => void listeners.delete(cb);
  },
  all: () => list,
  none: () => NONE,
  /** What a screen reader hears. */
  said: () => said,
  preview: (id: string) => previews.get(id) ?? null,
  /** One that got there, before any list of files has it. */
  arrived: (id: string) => arrived.get(id) ?? null,
  /** It was taken off its task. */
  forget: (id: string) => void arrived.delete(id),
  busy: (taskId?: string) => list.filter((u) => u.state !== "failed" && (!taskId || u.taskId === taskId)),
  landed: (taskId: string) => landed.get(taskId) ?? 0,
  isShown: (taskId: string) => shown.has(taskId),
  /** While a task is open. */
  show: (taskId: string) => {
    shown.set(taskId, (shown.get(taskId) ?? 0) + 1);
    tell();
    return () => {
      const left = (shown.get(taskId) ?? 1) - 1;
      if (left) shown.set(taskId, left);
      else shown.delete(taskId);
      tell();
    };
  },
};

const pictureSize = async (file: File) => {
  try {
    const b = await createImageBitmap(file);
    const size = { width: b.width, height: b.height };
    b.close();
    return size;
  } catch {
    return null;
  }
};

/** Puts them in line. `onDone` is told of each one that is on the task. */
export function addUploads(
  userId: string,
  files: readonly File[],
  to: Pick<Upload, "taskId" | "task" | "inComment">,
  onDone: (file: TaskFile) => void
): Upload[] {
  if (owner !== userId) dropAll();
  owner = userId;
  wakeFiles();
  if (!uploads.busy(to.taskId).length) landed.delete(to.taskId);
  const added = files.map((file): Upload => {
    const id = crypto.randomUUID();
    const name = cleanName(file.name);
    const mime = mimeOf(name) ?? "";
    jobs.set(id, { file, stop: new AbortController(), onDone });
    if (isImage(mime)) {
      previews.set(id, URL.createObjectURL(file));
      void pictureSize(file).then((size) => size && patch(id, size));
    }
    return { ...to, id, name, mime, bytes: file.size, width: null, height: null, state: "waiting", progress: 0, error: null, since: 0 };
  });
  list = [...list, ...added];
  if (added.length) say(added.length === 1 ? `Uploading ${added[0].name}` : `Uploading ${added.length} files`);
  tell();
  next();
  return added;
}

function next(): void {
  const going = list.filter((u) => u.state === "sending").length;
  for (const u of list.filter((x) => x.state === "waiting").slice(0, Math.max(0, AT_ONCE - going))) void send(u.id);
}

/** What went wrong, in a few words: "connection lost", or the server's own. */
class Refused extends Error {}
const reason = (error: unknown) => (error instanceof Refused ? error.message : "connection lost");

async function send(id: string): Promise<void> {
  const job = jobs.get(id);
  const u = list.find((x) => x.id === id);
  if (!job || !u) return;
  patch(id, { state: "sending", error: null, since: Date.now() });
  let quarter = 0;
  const onProgress = (share: number) => {
    const to = Math.min(0.99, share);
    const q = Math.floor(to * 4);
    if (q > quarter) {
      quarter = q;
      say(`${u.name}, ${q * 25}%`);
    }
    if (jobs.has(id)) patch(id, { progress: to });
  };
  const opts = { signal: job.stop.signal, asUser: owner };
  try {
    if (!job.url) {
      const at = await startFile({ task_id: u.taskId, name: u.name, bytes: u.bytes }, opts);
      if (!at.ok) throw refusal(at.status, at.message);
      job.url =
        at.data.mode === "local"
          ? await putHere(at.data.pathname, job, onProgress)
          : (
              await (await import("@vercel/blob/client")).put(at.data.pathname, job.file, {
                access: "public",
                token: at.data.token,
                contentType: u.mime,
                abortSignal: job.stop.signal,
                onUploadProgress: (e) => onProgress(e.percentage / 100),
              })
            ).url;
    }
    const added = await addTaskFile({ id, task_id: u.taskId, name: u.name, url: job.url, in_comment: u.inComment }, opts);
    if (!added.ok) {
      // Refused for good: what was stored is gone, so trying again starts over.
      if (added.status === 400) job.url = undefined;
      throw refusal(added.status, added.message);
    }
    if (!jobs.has(id)) return;
    jobs.delete(id);
    arrived.set(id, added.data);
    landed.set(u.taskId, uploads.landed(u.taskId) + 1);
    job.onDone(added.data);
    list = list.filter((x) => x.id !== id);
    say(`${u.name}, 100%`);
    tell();
  } catch (error) {
    if (!jobs.has(id)) return;
    const why = reason(error);
    say(`Couldn't upload ${u.name}: ${why}`);
    patch(id, { state: "failed", error: why, progress: 0 });
  }
  next();
}

const refusal = (status: number, message: string): Error => {
  if (message === FILE_MESSAGES.storageFull) return new Refused("storage is full");
  if (message === FILE_MESSAGES.taskFull) return new Refused(`a task can have up to ${FILE_LIMITS.perTask} files`);
  return status >= 400 && status < 500 && message ? new Refused(message.replace(/\.$/, "").replace(/^[A-Z](?=[a-z ])/, (c) => c.toLowerCase())) : status === 503 ? new Refused("files are not set up here") : new Error(message);
};

/** To this website, on a computer without Blob. `fetch` can't say how far it is. */
function putHere(path: string, job: Job, onProgress: (share: number) => void): Promise<string> {
  return new Promise((resolve, reject) => {
    const x = new XMLHttpRequest();
    x.open("PUT", path);
    x.upload.onprogress = (e) => e.lengthComputable && onProgress(e.loaded / e.total);
    x.onerror = () => reject(new Error("network"));
    x.onabort = () => reject(new Error("aborted"));
    x.onload = () => {
      try {
        const body = JSON.parse(x.responseText) as { data?: { url?: string } };
        if (x.status === 200 && body.data?.url) return resolve(body.data.url);
      } catch {
        /* not ours */
      }
      reject(new Error("refused"));
    };
    job.stop.signal.addEventListener("abort", () => x.abort());
    x.send(job.file);
  });
}

export function retryUpload(id: string): void {
  const job = jobs.get(id);
  if (!job) return;
  job.stop = new AbortController();
  patch(id, { state: "waiting", error: null, progress: 0 });
  next();
}

/** Stops it, or forgets one that failed. */
export function cancelUpload(id: string): void {
  const job = jobs.get(id);
  jobs.delete(id);
  job?.stop.abort();
  const url = previews.get(id);
  if (url) URL.revokeObjectURL(url);
  previews.delete(id);
  list = list.filter((u) => u.id !== id);
  tell();
  next();
}

function dropAll(): void {
  for (const u of list) cancelUpload(u.id);
  for (const url of previews.values()) URL.revokeObjectURL(url);
  previews.clear();
  arrived.clear();
  landed.clear();
}

/** How far all of them are, by their size: 0 to 1. */
export function shareOf(items: readonly Upload[]): number {
  const all = items.reduce((n, u) => n + u.bytes, 0);
  return all ? items.reduce((n, u) => n + u.bytes * u.progress, 0) / all : 0;
}

/** "about 10 s", once there is something to go by. */
export function timeLeft(items: readonly Upload[], now: number): string | null {
  const going = items.filter((u) => u.state === "sending" && u.since);
  const sent = going.reduce((n, u) => n + u.bytes * u.progress, 0);
  const took = going.length ? now - Math.min(...going.map((u) => u.since)) : 0;
  if (took < 1500 || sent <= 0) return null;
  const left = (items.reduce((n, u) => n + u.bytes * (1 - u.progress), 0) / sent) * (took / 1000);
  return left < 1 ? null : left < 55 ? `about ${left < 10 ? Math.ceil(left) : Math.ceil(left / 5) * 5} s` : `about ${Math.ceil(left / 60)} min`;
}
