import { MutationObserver } from "@tanstack/react-query";
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/app/api/taskRequests", async (orig) => ({
  ...(await orig<typeof import("@/app/api/taskRequests")>()),
  saveTagFilter: vi.fn(),
}));

import { saveTagFilter } from "@/app/api/taskRequests";
import type { TagFilter, Tags } from "@/app/contracts/responses";
import { invalidationsFor } from "../invalidation";
import { qk } from "../keys";
import { saveTagFilterOptions } from "../tags";
import { failResult, okResult, testClient } from "./helpers";

const U = "u1";
const KEY = qk.tags(U);
const filter = (list: string, tags: string[]): TagFilter => ({ list, tags, match: "all" });
const START: Tags = { tags: [{ id: "e", name: "errand", color: "orange", count: 2 }], filters: [filter("today", ["e"]), filter("x", ["e"])] };

beforeEach(() => vi.resetAllMocks());

describe("FEAT-26 saving a list's tag filter", () => {
  const run = async (v: TagFilter, answer: unknown) => {
    const qc = testClient();
    qc.setQueryData(KEY, START);
    vi.mocked(saveTagFilter).mockResolvedValueOnce(answer as never);
    await new MutationObserver(qc, saveTagFilterOptions(qc, U, v.list)).mutate(v).catch(() => undefined);
    return qc.getQueryData<Tags>(KEY)?.filters;
  };

  it("keeps the server's answer and leaves the other lists alone; no tags clears it", async () => {
    expect(await run(filter("x", []), okResult(filter("x", [])))).toEqual([filter("today", ["e"])]);
    expect(await run(filter("y", ["e"]), okResult(filter("y", ["e"])))).toHaveLength(3);
    expect(vi.mocked(saveTagFilter).mock.calls[0][1]).toMatchObject({ asUser: U });
  });

  it("a failure leaves the saved filter", async () => {
    expect(await run(filter("today", []), failResult("network"))).toEqual(START.filters);
  });

  it("the counts sit under the tasks, so every task change refreshes them", () => {
    expect(invalidationsFor("tags", U)).toEqual([qk.tasks(U)]);
    expect(KEY.slice(0, 3)).toEqual([...qk.tasks(U)]);
  });
});
