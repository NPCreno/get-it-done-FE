import { CreateFocusSessionRequestSchema, type CreateFocusSessionRequest } from "@/app/contracts/requests";
import type { ApiResult } from "./apiClient";
import { getActiveApiTransport } from "./apiTransport";

/**
 * R3 (plan 55-R3b §4): finished focus rounds, offline-safe. Every session goes into a `localStorage` queue
 * first, then the queue is flushed (right away, on `online`, and when a signed-in page loads). The server is
 * idempotent on `clientId`, so a retry never counts twice. Every storage access is guarded: a full or blocked
 * storage loses the session rather than breaking the timer.
 *
 * `/demo` never posts and never queues: while a transport is installed, a finished round is ignored here.
 */

export const FOCUS_QUEUE_KEY = "gid_focus_queue";
export const FOCUS_QUEUE_MAX = 50;

export type QueuedFocusSession = CreateFocusSessionRequest;

/** Minimal storage, so tests can pass a fake. */
export interface QueueStorage {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

function defaultStorage(): QueueStorage | null {
  try {
    return typeof window !== "undefined" ? window.localStorage : null;
  } catch {
    return null;
  }
}

export function readFocusQueue(storage: QueueStorage | null = defaultStorage()): QueuedFocusSession[] {
  if (!storage) return [];
  try {
    const raw = storage.getItem(FOCUS_QUEUE_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    // A broken item is dropped, never sent.
    return parsed.flatMap((item) => {
      const r = CreateFocusSessionRequestSchema.safeParse(item);
      return r.success ? [r.data] : [];
    });
  } catch {
    return [];
  }
}

export function writeFocusQueue(items: QueuedFocusSession[], storage: QueueStorage | null = defaultStorage()): void {
  if (!storage) return;
  try {
    storage.setItem(FOCUS_QUEUE_KEY, JSON.stringify(items.slice(-FOCUS_QUEUE_MAX)));
  } catch {
    // Full or blocked storage: the session is lost, the timer carries on.
  }
}

/** Adds a session at the end; past 50 the oldest go. */
export function enqueueFocusSession(session: QueuedFocusSession, storage: QueueStorage | null = defaultStorage()): void {
  const items = readFocusQueue(storage);
  if (items.some((i) => i.clientId === session.clientId)) return;
  writeFocusQueue([...items, session], storage);
}

function newClientId(): string {
  return crypto.randomUUID();
}

/** The request for a finished round: `startedAt = endedAt − minutes`. */
export function sessionFromRound(
  round: { minutes: number; endedAt: Date; taskId: string | null },
  clientId: string = newClientId()
): QueuedFocusSession {
  const ended = round.endedAt.getTime();
  return {
    clientId,
    minutes: round.minutes,
    startedAt: new Date(ended - round.minutes * 60_000).toISOString(),
    endedAt: new Date(ended).toISOString(),
    ...(round.taskId ? { taskId: round.taskId } : {}),
  };
}

export type FlushOutcome = "done" | "keep" | "drop";

/**
 * What a POST's result means for the queued item. Stored (2xx, also a repeat) → done. Kept for later: no
 * network, a timeout, 401 (after sign-in), 429 and 5xx. Dropped: every other 4xx (the server will never take it)
 * and our own invalid payload.
 */
export function flushOutcomeOf(result: ApiResult<unknown>): FlushOutcome {
  if (result.ok) return "done";
  if (result.kind === "invalid_response") return "done"; // a 2xx the schema didn't like: it was stored
  if (result.kind === "invalid_request") return "drop";
  if (result.kind === "network" || result.kind === "timeout" || result.kind === "aborted" || result.kind === "unauthorized") return "keep";
  if (result.status === 401 || result.status === 429) return "keep";
  if (result.status >= 400 && result.status < 500) return "drop";
  return "keep";
}

type Poster = (session: QueuedFocusSession) => Promise<ApiResult<unknown>>;

let flushing: Promise<number> | null = null;

/**
 * Posts the queue in order, one at a time. Removes what was stored or dropped; stops at the first item to
 * keep (offline, signed out, throttled), so nothing is hammered. One flush at a time. Resolves with the
 * number of sessions stored.
 */
export function flushFocusQueue(post: Poster, storage: QueueStorage | null = defaultStorage()): Promise<number> {
  if (flushing) return flushing;
  const run = async () => {
    let stored = 0;
    for (;;) {
      const [next] = readFocusQueue(storage);
      if (!next) break;
      const outcome = flushOutcomeOf(await post(next));
      if (outcome === "keep") break;
      if (outcome === "done") stored += 1;
      writeFocusQueue(
        readFocusQueue(storage).filter((i) => i.clientId !== next.clientId),
        storage
      );
    }
    return stored;
  };
  // `.finally` always runs after this assignment, even when an empty queue finishes at once.
  const current = run().finally(() => {
    if (flushing === current) flushing = null;
  });
  flushing = current;
  return current;
}

type QueuedListener = () => void;
const queuedListeners = new Set<QueuedListener>();

/** The flusher (mounted on signed-in pages) hears about a new session at once. */
export function onFocusSessionQueued(listener: QueuedListener): () => void {
  queuedListeners.add(listener);
  return () => {
    queuedListeners.delete(listener);
  };
}

/** Called by the timer when a focus round ends. Never throws. */
export function recordFocusRound(
  round: { minutes: number; endedAt: Date; taskId: string | null },
  storage: QueueStorage | null = defaultStorage()
): void {
  try {
    if (getActiveApiTransport()) return; // /demo: never posts, never queues
    enqueueFocusSession(sessionFromRound(round), storage);
    queuedListeners.forEach((l) => l());
  } catch (error) {
    console.error("Could not record the focus session:", error);
  }
}
