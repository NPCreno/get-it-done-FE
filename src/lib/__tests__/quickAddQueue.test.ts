import { describe, expect, it } from "vitest";
import type { ApiResult } from "@/lib/apiClient";
import { enqueueQuickTask, flushQuickQueue, readQuickQueue } from "@/lib/quickAddQueue";

const memory = () => {
  const m = new Map<string, string>();
  return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v) };
};
const draft = (title: string) => ({ title, priority: "Medium", status: "Pending", isRecurring: false });
const ok = { ok: true, status: 201, data: {} } as unknown as ApiResult<unknown>;
const fail = (kind: string, status: number) => ({ ok: false, kind, status, message: "" }) as unknown as ApiResult<unknown>;

describe("FEAT-24 offline queue", () => {
  it("sends this account's tasks in order, once", async () => {
    const s = memory();
    expect(enqueueQuickTask("u1", draft("one"), s)).toBe(true);
    enqueueQuickTask("u2", draft("other"), s);
    enqueueQuickTask("u1", draft("two"), s);
    const sent: string[] = [];
    const r = await flushQuickQueue("u1", async (d) => (sent.push(d.title), ok), s);
    expect([sent, r]).toEqual([["one", "two"], { added: 2, refused: [] }]);
    expect(readQuickQueue(s).map((i) => i.draft.title)).toEqual(["other"]);
  });
  it("keeps what couldn't be sent and reports what was refused", async () => {
    const s = memory();
    enqueueQuickTask("u1", draft("bad"), s);
    enqueueQuickTask("u1", draft("later"), s);
    const answers = [fail("http", 400), fail("network", 0)];
    expect(await flushQuickQueue("u1", async () => answers.shift()!, s)).toEqual({ added: 0, refused: ["bad"] });
    expect(readQuickQueue(s).map((i) => i.draft.title)).toEqual(["later"]);
  });
  it("says so when it can't be kept", () => {
    expect(enqueueQuickTask("u1", draft("x"), memory())).toBe(false);
    expect(enqueueQuickTask("u1", draft("fine"), null)).toBe(false);
  });
});
