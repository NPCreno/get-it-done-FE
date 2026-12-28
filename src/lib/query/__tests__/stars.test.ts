import { MutationObserver } from "@tanstack/react-query";
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/app/api/taskRequests", async (orig) => ({
  ...(await orig<typeof import("@/app/api/taskRequests")>()),
  setTaskStar: vi.fn(),
}));

import { setTaskStar } from "@/app/api/taskRequests";
import { qk } from "../keys";
import { TASK_DATA_KEY } from "../mutations";
import { setTaskStarOptions } from "../stars";
import { ALL_TIME_WINDOW } from "../window";
import { deferred, failResult, flush, okResult, testClient } from "./helpers";

const U = "u1";
const PROJECT = qk.projectTasks(U, "P", ALL_TIME_WINDOW);
const STARRED = qk.starred(U, "UTC");
const row = (task_id: string, starred = false, template_id: string | null = null) => ({ task_id, starred, template_id });
type Row = ReturnType<typeof row>;
const api = () => vi.mocked(setTaskStar);

function seed() {
  const qc = testClient();
  qc.setQueryData(PROJECT, [row("a"), row("b", false, "T"), row("c", false, "T")]);
  qc.setQueryData(STARRED, [row("z", true)]);
  const stars = () => qc.getQueryData<Row[]>(PROJECT)!.map((t) => t.starred);
  const star = (taskId: string, to: boolean, templateId: string | null = null) =>
    new MutationObserver(qc, setTaskStarOptions(qc, U, taskId)).mutate({ taskId, templateId, to });
  return { qc, stars, star };
}

beforeEach(() => vi.clearAllMocks());

describe("FEAT-22 starring a task", () => {
  it("shows at once in every list, then refetches the task lists", async () => {
    const { qc, stars, star } = seed();
    const d = deferred<ReturnType<typeof okResult>>();
    api().mockReturnValueOnce(d.promise as never);
    const spy = vi.spyOn(qc, "invalidateQueries");
    const run = star("a", true);
    await flush();
    expect(stars()).toEqual([true, false, false]);
    expect(spy).not.toHaveBeenCalled();
    d.resolve(okResult({}));
    await run;
    expect(api().mock.calls[0].slice(0, 2)).toEqual(["a", true]);
    expect(spy.mock.calls.map((c) => c[0]?.queryKey)).toEqual([qk.tasks(U)]);
  });

  it("stars every copy of a repeating task", async () => {
    const { stars, star } = seed();
    api().mockResolvedValueOnce(okResult({}) as never);
    await star("b", true, "T");
    expect(stars()).toEqual([false, true, true]);
  });

  it("a failure puts the star back", async () => {
    const { stars, star } = seed();
    api().mockResolvedValueOnce(failResult("network") as never);
    await expect(star("a", true)).rejects.toBeTruthy();
    expect(stars()).toEqual([false, false, false]);
  });

  it("quick changes reach the server in order, and an old failure leaves the newest alone", async () => {
    const { stars, star } = seed();
    const first = deferred<ReturnType<typeof failResult>>();
    api().mockReturnValueOnce(first.promise as never).mockResolvedValue(okResult({}) as never);
    const a = star("a", true).catch(() => undefined);
    await flush();
    const b = star("a", false);
    const c = star("a", true);
    await flush();
    expect(api()).toHaveBeenCalledTimes(1);
    first.resolve(failResult("network"));
    await Promise.all([a, b, c]);
    expect(api().mock.calls.map((x) => x[1])).toEqual([true, false, true]);
    expect(stars()).toEqual([true, false, false]);
  });

  it("does not refetch over a task change that is still saving", async () => {
    const { qc, star } = seed();
    const d = deferred<void>();
    const other = new MutationObserver(qc, { mutationKey: TASK_DATA_KEY, mutationFn: () => d.promise }).mutate();
    const spy = vi.spyOn(qc, "invalidateQueries");
    api().mockResolvedValueOnce(okResult({}) as never);
    await star("a", true);
    expect(spy).not.toHaveBeenCalled();
    d.resolve();
    await other;
  });
});
