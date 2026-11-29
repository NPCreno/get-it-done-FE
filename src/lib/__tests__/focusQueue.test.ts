import { afterEach, describe, expect, it, vi } from "vitest";
import type { ApiResult } from "../apiClient";
import { installApiTransport } from "../apiTransport";
import {
  FOCUS_QUEUE_KEY,
  FOCUS_QUEUE_MAX,
  enqueueFocusSession,
  flushFocusQueue,
  flushOutcomeOf,
  readFocusQueue,
  recordFocusRound,
  sessionFromRound,
  type QueueStorage,
  type QueuedFocusSession,
} from "../focusQueue";

/** R3 §4: the offline-safe focus queue. */

function memory(): QueueStorage & { data: Record<string, string> } {
  const data: Record<string, string> = {};
  return {
    data,
    getItem: (k) => (k in data ? data[k] : null),
    setItem: (k, v) => {
      data[k] = v;
    },
  };
}

const uuid = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
const session = (n: number, taskId?: string): QueuedFocusSession =>
  sessionFromRound({ minutes: 25, endedAt: new Date(Date.UTC(2026, 10, 30, 10, n)), taskId: taskId ?? null }, uuid(n));

const ok: ApiResult<unknown> = { ok: true, status: 201, data: {} };
const fail = (status: number, kind: "http" | "forbidden" | "network" | "unauthorized" = "http"): ApiResult<unknown> => ({
  ok: false,
  status,
  kind,
  message: "x",
});

afterEach(() => vi.restoreAllMocks());

describe("a session from a finished round", () => {
  it("startedAt = endedAt − minutes; the task only when linked", () => {
    const s = sessionFromRound({ minutes: 25, endedAt: new Date("2026-11-30T10:25:00Z"), taskId: "t1" }, uuid(1));
    expect(s).toEqual({ clientId: uuid(1), minutes: 25, startedAt: "2026-11-30T10:00:00.000Z", endedAt: "2026-11-30T10:25:00.000Z", taskId: "t1" });
    expect("taskId" in session(2)).toBe(false);
  });

  it("a fresh clientId per round", () => {
    const a = sessionFromRound({ minutes: 25, endedAt: new Date(), taskId: null });
    const b = sessionFromRound({ minutes: 25, endedAt: new Date(), taskId: null });
    expect(a.clientId).not.toBe(b.clientId);
  });
});

describe("the queue", () => {
  it("enqueues once per clientId and caps at 50 (oldest go)", () => {
    const st = memory();
    enqueueFocusSession(session(1), st);
    enqueueFocusSession(session(1), st);
    expect(readFocusQueue(st)).toHaveLength(1);
    for (let i = 2; i <= 60; i++) enqueueFocusSession(session(i), st);
    const q = readFocusQueue(st);
    expect(FOCUS_QUEUE_MAX).toBe(50);
    expect(q).toHaveLength(50);
    expect(q[0].clientId).toBe(uuid(11));
    expect(q[49].clientId).toBe(uuid(60));
  });

  it("broken storage or items never throw and are never sent", () => {
    const st = memory();
    st.data[FOCUS_QUEUE_KEY] = "{not json";
    expect(readFocusQueue(st)).toEqual([]);
    st.data[FOCUS_QUEUE_KEY] = JSON.stringify([{ clientId: "nope" }, session(3)]);
    expect(readFocusQueue(st).map((s) => s.clientId)).toEqual([uuid(3)]);
    const throwing: QueueStorage = {
      getItem: () => {
        throw new Error("blocked");
      },
      setItem: () => {
        throw new Error("full");
      },
    };
    expect(readFocusQueue(throwing)).toEqual([]);
    expect(() => enqueueFocusSession(session(4), throwing)).not.toThrow();
  });
});

describe("outcomes", () => {
  it("stored → done; 401, 429, 5xx, offline → keep; other 4xx → drop", () => {
    expect(flushOutcomeOf(ok)).toBe("done");
    expect(flushOutcomeOf({ ok: true, status: 200, data: {} })).toBe("done"); // a repeat clientId
    expect(flushOutcomeOf(fail(401, "forbidden"))).toBe("keep");
    expect(flushOutcomeOf(fail(401, "unauthorized"))).toBe("keep");
    expect(flushOutcomeOf(fail(429))).toBe("keep");
    expect(flushOutcomeOf(fail(503))).toBe("keep");
    expect(flushOutcomeOf(fail(0, "network"))).toBe("keep");
    expect(flushOutcomeOf(fail(400))).toBe("drop");
    expect(flushOutcomeOf(fail(404))).toBe("drop");
    expect(flushOutcomeOf(fail(403, "forbidden"))).toBe("drop");
  });
});

describe("flush", () => {
  it("posts in order and empties the queue", async () => {
    const st = memory();
    [1, 2, 3].forEach((n) => enqueueFocusSession(session(n), st));
    const sent: string[] = [];
    const stored = await flushFocusQueue(async (s) => {
      sent.push(s.clientId);
      return ok;
    }, st);
    expect(stored).toBe(3);
    expect(sent).toEqual([uuid(1), uuid(2), uuid(3)]);
    expect(readFocusQueue(st)).toEqual([]);
  });

  it("a 400 drops that item and carries on", async () => {
    const st = memory();
    [1, 2].forEach((n) => enqueueFocusSession(session(n), st));
    const stored = await flushFocusQueue(async (s) => (s.clientId === uuid(1) ? fail(400) : ok), st);
    expect(stored).toBe(1);
    expect(readFocusQueue(st)).toEqual([]);
  });

  it("a 401 keeps everything for after sign-in and stops", async () => {
    const st = memory();
    [1, 2].forEach((n) => enqueueFocusSession(session(n), st));
    const post = vi.fn(async () => fail(401, "forbidden"));
    expect(await flushFocusQueue(post, st)).toBe(0);
    expect(post).toHaveBeenCalledTimes(1);
    expect(readFocusQueue(st).map((s) => s.clientId)).toEqual([uuid(1), uuid(2)]);
  });

  it("a retry after going offline posts the same clientId again (the server keeps one row)", async () => {
    const st = memory();
    enqueueFocusSession(session(1), st);
    const server = new Map<string, number>();
    let online = false;
    const post = async (s: QueuedFocusSession) => {
      if (!online) return fail(0, "network");
      server.set(s.clientId, (server.get(s.clientId) ?? 0) + 1);
      return ok;
    };
    await flushFocusQueue(post, st);
    expect(readFocusQueue(st)).toHaveLength(1);
    online = true;
    await flushFocusQueue(post, st);
    await flushFocusQueue(post, st);
    expect([...server.entries()]).toEqual([[uuid(1), 1]]);
    expect(readFocusQueue(st)).toEqual([]);
  });

  it("one flush at a time", async () => {
    const st = memory();
    enqueueFocusSession(session(1), st);
    let calls = 0;
    const post = async () => {
      calls += 1;
      await Promise.resolve();
      return ok;
    };
    await Promise.all([flushFocusQueue(post, st), flushFocusQueue(post, st)]);
    expect(calls).toBe(1);
  });
});

describe("recording a round", () => {
  it("queues it", () => {
    const st = memory();
    recordFocusRound({ minutes: 25, endedAt: new Date(), taskId: "t9" }, st);
    expect(readFocusQueue(st)).toHaveLength(1);
    expect(readFocusQueue(st)[0].taskId).toBe("t9");
  });

  it("/demo (a transport installed) never queues", () => {
    const st = memory();
    const release = installApiTransport(async () => ({ status: 501, text: "{}" }));
    try {
      recordFocusRound({ minutes: 25, endedAt: new Date(), taskId: null }, st);
    } finally {
      release();
    }
    expect(readFocusQueue(st)).toEqual([]);
  });
});

describe("flush guard", () => {
  it("an empty queue does not leave the guard stuck", async () => {
    const st = memory();
    expect(await flushFocusQueue(async () => ok, st)).toBe(0);
    enqueueFocusSession(session(7), st);
    expect(await flushFocusQueue(async () => ok, st)).toBe(1);
  });
});
