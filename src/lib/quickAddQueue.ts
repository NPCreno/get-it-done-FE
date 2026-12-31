import { CreateTaskRequestSchema, type CreateTaskRequest } from "@/app/contracts/requests";
import type { ApiResult } from "./apiClient";
import { flushOutcomeOf, type QueueStorage } from "./focusQueue";

/**
 * FEAT-24: tasks added while offline wait here (localStorage, per account) and are sent when the browser is back.
 * Only tasks the browser knew it couldn't send are queued. There is no request id on `POST /tasks/create`, so an
 * item whose answer was lost on the way back could be added twice; that beats losing it.
 */
export const QUICK_QUEUE_KEY = "gid:quick-add-queue";
const QUEUE_MAX = 100;

export interface QueuedTask {
  id: string;
  userId: string;
  draft: CreateTaskRequest;
}

function browserStorage(): QueueStorage | null {
  try {
    return typeof window === "undefined" ? null : window.localStorage;
  } catch {
    return null;
  }
}

export function readQuickQueue(storage: QueueStorage | null = browserStorage()): QueuedTask[] {
  try {
    const parsed: unknown = JSON.parse(storage?.getItem(QUICK_QUEUE_KEY) ?? "[]");
    if (!Array.isArray(parsed)) return [];
    return parsed.flatMap((i: Partial<QueuedTask> | null) => {
      const draft = CreateTaskRequestSchema.safeParse(i?.draft);
      return draft.success && typeof i?.id === "string" && typeof i.userId === "string" ? [{ id: i.id, userId: i.userId, draft: draft.data }] : [];
    });
  } catch {
    return [];
  }
}

function write(items: QueuedTask[], storage: QueueStorage | null): boolean {
  try {
    if (!storage) return false;
    storage.setItem(QUICK_QUEUE_KEY, JSON.stringify(items));
    return true;
  } catch {
    return false;
  }
}

/** False when it couldn't be kept (storage full or blocked, or the draft isn't valid): the caller keeps the text. */
export function enqueueQuickTask(userId: string, draft: unknown, storage: QueueStorage | null = browserStorage()): boolean {
  const ok = CreateTaskRequestSchema.safeParse(draft);
  const items = readQuickQueue(storage);
  if (!ok.success || !userId || items.length >= QUEUE_MAX) return false;
  return write([...items, { id: crypto.randomUUID(), userId, draft: ok.data }], storage);
}

export interface FlushResult {
  added: number;
  /** Titles the server refused for good. */
  refused: string[];
}

/** Sends this account's queued tasks in order; stops at the first one that has to wait. */
export async function flushQuickQueue(
  userId: string,
  post: (draft: CreateTaskRequest) => Promise<ApiResult<unknown>>,
  storage: QueueStorage | null = browserStorage()
): Promise<FlushResult> {
  const result: FlushResult = { added: 0, refused: [] };
  for (;;) {
    const next = readQuickQueue(storage).find((i) => i.userId === userId);
    if (!next) return result;
    const outcome = flushOutcomeOf(await post(next.draft));
    if (outcome === "keep") return result;
    if (outcome === "done") result.added += 1;
    else result.refused.push(next.draft.title);
    // Couldn't take it off the list: stop, or it would be sent for ever.
    if (!write(readQuickQueue(storage).filter((i) => i.id !== next.id), storage)) return result;
  }
}
