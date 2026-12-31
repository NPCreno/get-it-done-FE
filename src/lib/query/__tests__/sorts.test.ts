import { MutationObserver } from "@tanstack/react-query";
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/app/api/taskRequests", async (orig) => ({
  ...(await orig<typeof import("@/app/api/taskRequests")>()),
  saveTaskSort: vi.fn(),
}));

import { saveTaskSort } from "@/app/api/taskRequests";
import type { SaveSortRequest } from "@/app/contracts/requests";
import type { ListSort } from "@/app/contracts/responses";
import { qk } from "../keys";
import { saveSortOptions } from "../sorts";
import { deferred, failResult, flush, okResult, testClient } from "./helpers";

const U = "u1";
const KEY = qk.taskSorts(U);
const api = () => vi.mocked(saveTaskSort);
const sort = (field: ListSort["field"], order: string[] = [], list = "today"): ListSort => ({ list, field, dir: "asc", order });

function seed(start: ListSort[]) {
  const qc = testClient();
  qc.setQueryData(KEY, start);
  const today = () => qc.getQueryData<ListSort[]>(KEY)?.find((s) => s.list === "today");
  const save = (v: SaveSortRequest) => new MutationObserver(qc, saveSortOptions(qc, U, v.list)).mutate(v);
  return { qc, today, save };
}

beforeEach(() => vi.resetAllMocks());

describe("FEAT-23 saving a list's sort", () => {
  it("shows at once, keeps the manual order, then takes the server's answer", async () => {
    const { qc, today, save } = seed([sort("due", ["a", "b"]), sort("title", [], "starred-everywhere")]);
    const d = deferred<ReturnType<typeof okResult>>();
    api().mockReturnValueOnce(d.promise as never);
    const run = save({ list: "today", field: "title", dir: "asc" });
    await flush();
    expect(today()).toEqual(sort("title", ["a", "b"]));
    expect(api().mock.calls[0]).toEqual([{ list: "today", field: "title", dir: "asc" }, expect.objectContaining({ asUser: U })]);
    d.resolve(okResult(sort("title", ["a"])));
    await run;
    expect(today()).toEqual(sort("title", ["a"]));
    expect(qc.getQueryData<ListSort[]>(KEY)).toHaveLength(2);
  });

  it("a failure puts back what was there, a first sort included, and reads the server again", async () => {
    for (const start of [[sort("due", ["a"])], []]) {
      const { qc, today, save } = seed(start);
      const spy = vi.spyOn(qc, "invalidateQueries");
      api().mockResolvedValueOnce(failResult("network") as never);
      await expect(save({ ...sort("manual", ["b", "a"]) })).rejects.toBeTruthy();
      expect(today()).toEqual(start[0]);
      expect(spy).toHaveBeenCalledWith({ queryKey: KEY });
    }
  });

  it("quick saves go out in order; an older failure or answer leaves the newest alone", async () => {
    const { today, save } = seed([sort("due")]);
    const first = deferred<ReturnType<typeof failResult>>();
    api().mockReturnValueOnce(first.promise as never).mockImplementation(async (v) => okResult(v) as never);
    const a = save(sort("manual", ["a", "b"])).catch(() => undefined);
    await flush();
    const b = save(sort("manual", ["b", "a"]));
    await flush();
    expect(api()).toHaveBeenCalledTimes(1);
    expect(today()?.order).toEqual(["b", "a"]);
    first.resolve(failResult("network"));
    await Promise.all([a, b]);
    expect(api().mock.calls.map((c) => c[0].order)).toEqual([["a", "b"], ["b", "a"]]);
    expect(today()?.order).toEqual(["b", "a"]);
  });
});
