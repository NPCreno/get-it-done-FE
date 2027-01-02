import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/app/api/taskRequests", async (orig) => ({
  ...(await orig<typeof import("@/app/api/taskRequests")>()),
  updateTaskStatus: vi.fn(),
  updateTaskApi: vi.fn(),
  moveTask: vi.fn(),
  setTaskAssignee: vi.fn(),
}));

import { moveTask, setTaskAssignee, updateTaskApi, updateTaskStatus } from "@/app/api/taskRequests";
import type { ITask } from "@/app/interface/ITask";
import { BULK_AT_ONCE, datesItem, deleteItem, doneItem, dueItem, moveItem, putBack, runBulk, starItem } from "../bulk";
import { qk } from "../keys";
import { ALL_TIME_WINDOW } from "../window";
import { deferred, failResult, flush, okResult, testClient } from "./helpers";

const U = "u1";
const P = qk.projectTasks(U, "P", ALL_TIME_WINDOW);
const Q = qk.projectTasks(U, "Q", ALL_TIME_WINDOW);
const task = (task_id: string, o: Partial<ITask> = {}) => ({ task_id, title: task_id, status: "Pending", priority: "Medium", due_date: null, project_id: "P", ...o }) as ITask;
const rows = (n: number) => Array.from({ length: n }, (_, i) => task(`t${i}`));

function seed(list: ITask[]) {
  const qc = testClient();
  qc.setQueryData(P, list);
  qc.setQueryData(Q, [task("q", { project_id: "Q" })]);
  const get = (k = P) => qc.getQueryData<ITask[]>(k)!;
  return { qc, get };
}
beforeEach(() => vi.resetAllMocks());

describe("FEAT-28 several changes at once", () => {
  it("draws all of them at once, sends five at a time and refetches once", async () => {
    const list = rows(12);
    const { qc, get } = seed(list);
    const spy = vi.spyOn(qc, "invalidateQueries");
    const gates = list.map(() => deferred<ReturnType<typeof okResult>>());
    let i = 0;
    vi.mocked(updateTaskStatus).mockImplementation((() => gates[i++].promise) as never);
    const run = runBulk(qc, U, list.map(doneItem));
    await flush();
    expect(get().every((t) => t.status === "Complete")).toBe(true);
    expect(updateTaskStatus).toHaveBeenCalledTimes(BULK_AT_ONCE);
    gates.forEach((g) => g.resolve(okResult({})));
    const out = await run;
    await flush();
    expect([out.ok.length, out.failed.length]).toEqual([12, 0]);
    expect(spy.mock.calls.filter((c) => JSON.stringify(c[0]?.queryKey) === JSON.stringify(qk.tasks(U)))).toHaveLength(1);
  });

  it("never rejects: what failed is told and drawn as it was, the rest stays", async () => {
    const list = rows(3);
    const { qc, get } = seed(list);
    vi.mocked(updateTaskStatus).mockImplementation(((id: string) => Promise.resolve(id === "t1" ? failResult() : okResult({}))) as never);
    const out = await runBulk(qc, U, list.map(doneItem));
    expect(out.failed.map((x) => x.task.task_id)).toEqual(["t1"]);
    expect(out.failure?.kind).toBe("http");
    expect(get().map((t) => t.status)).toEqual(["Complete", "Pending", "Complete"]);
  });

  it("a deleted task that failed comes back where it was", () => {
    const list = rows(4);
    expect(putBack([list[0], list[3]], list, new Set(["t2"])).map((t) => t.task_id)).toEqual(["t0", "t2", "t3"]);
    expect(putBack([list[1]], list, new Set(["t0"])).map((t) => t.task_id)).toEqual(["t0", "t1"]);
  });

  it("a moved task leaves its list for the top of the other; Undo gives the assignee back", async () => {
    const list = [task("a", { assignee_id: "x", assignee_username: "X" }), task("b")];
    const { qc, get } = seed(list);
    vi.mocked(moveTask).mockResolvedValue(okResult({}) as never);
    vi.mocked(setTaskAssignee).mockResolvedValue(okResult({}) as never);
    const item = moveItem(list[0], { project_id: "Q", title: "Q" });
    await runBulk(qc, U, [item]);
    expect(get().map((t) => t.task_id)).toEqual(["b"]);
    expect(get(Q).map((t) => [t.task_id, t.assignee_id ?? null])).toEqual([["a", null], ["q", null]]);
    await runBulk(qc, U, [item.undo!(null)!]);
    expect(vi.mocked(moveTask).mock.calls.map((c) => c[1])).toEqual([{ projectId: "Q" }, { projectId: "P" }]);
    expect(setTaskAssignee).toHaveBeenCalledWith("a", "x");
    expect(get().map((t) => t.task_id)).toEqual(["a", "b"]);
  });

  it("out of its project is a move to null", async () => {
    const { qc } = seed([task("a")]);
    vi.mocked(moveTask).mockResolvedValue(okResult({}) as never);
    await runBulk(qc, U, [moveItem(task("a"), null)]);
    expect(moveTask).toHaveBeenCalledWith("a", { projectId: null });
  });
});

describe("FEAT-28 one change", () => {
  it("a date that is the same already is no change", () => {
    expect(dueItem(task("a", { due_date: "2027-01-02T10:00:00Z" }), "2027-01-02T10:00:00.000Z")).toBeNull();
    expect(dueItem(task("a"), null)).toBeNull();
  });
  it("FEAT-33: a task with a start keeps its length; one without is sent no start", () => {
    const at = (d: number, h: number) => new Date(2027, 0, d, h).toISOString();
    const bar = task("a", { start_date: at(4, 0), due_date: at(8, 17) });
    expect(dueItem(bar, at(10, 17))!.patch).toMatchObject({ start_date: at(6, 0), due_date: at(10, 17) });
    expect(dueItem(bar, null)!.patch).toMatchObject({ start_date: null, due_date: null });
    const item = datesItem(bar, { start_date: null, due_date: at(8, 17) })!;
    expect(item.patch).toMatchObject({ start_date: null });
    expect(item.undo!(null)!.patch).toMatchObject({ start_date: at(4, 0), due_date: at(8, 17) });
    expect(datesItem(bar, { start_date: at(4, 0), due_date: at(8, 17) })).toBeNull();
  });

  it("an overdue task with a new date is pending again, and Undo makes it late", async () => {
    vi.mocked(updateTaskApi).mockResolvedValue(okResult({}) as never);
    const item = dueItem(task("a", { due_date: "2026-12-30T10:00:00Z", status: "Overdue" }), "2027-01-05T10:00:00Z")!;
    expect(item.patch).toEqual({ due_date: "2027-01-05T10:00:00Z", status: "Pending" });
    await item.undo!(null)!.send();
    expect(updateTaskApi).toHaveBeenCalledWith("a", { due_date: "2026-12-30T10:00:00Z", status: "Overdue" });
  });
  it("a star is for the whole series; a delete without a trash entry has no Undo", () => {
    expect(starItem(task("a", { template_id: "T" }), true).series).toBe("T");
    expect(deleteItem(task("a")).undo!({})).toBeNull();
  });
});
