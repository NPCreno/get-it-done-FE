vi.mock("@/app/api/taskRequests", () => ({ moveTask: vi.fn() }));
vi.mock("@/app/api/projectsRequests", () => ({ putBoardFilters: vi.fn(), getBoardFilters: vi.fn() }));
vi.mock("@/lib/sessionUser", () => ({ signedInUserId: vi.fn(() => "u1"), tokenUserId: vi.fn() }));

import { MutationObserver } from "@tanstack/react-query";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { moveTask } from "@/app/api/taskRequests";
import { putBoardFilters } from "@/app/api/projectsRequests";
import { signedInUserId } from "@/lib/sessionUser";
import type { BoardFilters, ProjectTask } from "@/app/contracts/responses";
import { DEFAULT_BOARD_FILTERS } from "@/lib/boards";
import { moveTaskOptions, saveBoardFiltersOptions } from "../boards";
import { boardMoveInvalidations } from "../invalidation";
import { qk } from "../keys";
import { ALL_TIME_WINDOW } from "../window";
import { deferred, failResult, flush, okResult, testClient } from "./helpers";

const U = "u1";
const t = (id: string, project_id: string): ProjectTask =>
  ({ task_id: id, project_id, assignee_id: "u2", assignee_username: "bo", title: id }) as unknown as ProjectTask;
const ids = (list: ProjectTask[] | undefined) => list?.map((x) => x.task_id);

describe("FEAT-15 move a card", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(signedInUserId).mockReturnValue(U);
  });

  it("reorders in place at once, and rolls back on failure", async () => {
    const qc = testClient();
    const key = qk.projectTasks(U, "P", ALL_TIME_WINDOW);
    const list = [t("a", "P"), t("b", "P"), t("c", "P")];
    qc.setQueryData(key, list);
    const d = deferred<ReturnType<typeof failResult>>();
    vi.mocked(moveTask).mockReturnValue(d.promise as never);
    const p = new MutationObserver(qc, moveTaskOptions(qc, U)).mutate({ task: list[2], toProjectId: "P", slot: { afterId: "b" } }).catch(() => {});
    await flush();
    expect(ids(qc.getQueryData(key))).toEqual(["a", "c", "b"]);
    expect(vi.mocked(moveTask)).toHaveBeenCalledWith("c", { projectId: "P", afterId: "b" }, U);
    d.resolve(failResult());
    await p;
    expect(ids(qc.getQueryData(key))).toEqual(["a", "b", "c"]);
  });

  it("to another board: leaves one, lands first on the other unassigned", async () => {
    const qc = testClient();
    const from = qk.projectTasks(U, "P", ALL_TIME_WINDOW);
    const to = qk.projectTasks(U, "Q", ALL_TIME_WINDOW);
    qc.setQueryData(from, [t("a", "P"), t("b", "P")]);
    qc.setQueryData(to, [t("x", "Q")]);
    vi.mocked(moveTask).mockResolvedValue(okResult({ task_id: "a", project_id: "Q", position: "0V", assignee_id: null }) as never);
    await new MutationObserver(qc, moveTaskOptions(qc, U)).mutate({ task: t("a", "P"), toProjectId: "Q", slot: {} });
    expect(ids(qc.getQueryData(from))).toEqual(["b"]);
    const landed = qc.getQueryData<ProjectTask[]>(to)!;
    expect(ids(landed)).toEqual(["a", "x"]);
    expect(landed[0]).toMatchObject({ project_id: "Q", assignee_id: null });
  });

  it("invalidates one board for a reorder, both boards and the lists for a move", () => {
    expect(boardMoveInvalidations(U, "P", "P")).toEqual([qk.projectTasksOf(U, "P")]);
    expect(boardMoveInvalidations(U, "P", "Q")).toEqual([
      qk.projectTasksOf(U, "P"),
      qk.projectTasksOf(U, "Q"),
      qk.upcomingAll(U),
      qk.starredAll(U),
      qk.projects(U),
      qk.analytics(U),
    ]);
  });

  it("a failed move puts the card back but keeps what changed on it meanwhile", async () => {
    const qc = testClient();
    const key = qk.projectTasks(U, "P", ALL_TIME_WINDOW);
    const list = [t("a", "P"), t("b", "P"), t("c", "P")];
    qc.setQueryData(key, list);
    const d = deferred<ReturnType<typeof failResult>>();
    vi.mocked(moveTask).mockReturnValue(d.promise as never);
    const p = new MutationObserver(qc, moveTaskOptions(qc, U)).mutate({ task: list[2], toProjectId: "P", slot: { afterId: "b" } }).catch(() => {});
    await flush();
    // The card is ticked while the move is in flight.
    qc.setQueryData<ProjectTask[]>(key, (cur) => cur!.map((x) => (x.task_id === "c" ? ({ ...x, status: "Complete" } as ProjectTask) : x)));
    d.resolve(failResult());
    await p;
    const after = qc.getQueryData<ProjectTask[]>(key)!;
    expect(ids(after)).toEqual(["a", "b", "c"]);
    expect(after[2].status).toBe("Complete");
  });

  it("moves of one card reach the server in order", async () => {
    const qc = testClient();
    const key = qk.projectTasks(U, "P", ALL_TIME_WINDOW);
    const list = [t("a", "P"), t("b", "P"), t("c", "P")];
    qc.setQueryData(key, list);
    const first = deferred<ReturnType<typeof okResult>>();
    vi.mocked(moveTask).mockReturnValueOnce(first.promise as never).mockResolvedValueOnce(okResult({ task_id: "c", project_id: "P", position: "1" }) as never);
    const o = moveTaskOptions(qc, U);
    const p1 = new MutationObserver(qc, o).mutate({ task: list[2], toProjectId: "P", slot: { beforeId: "a" } });
    const p2 = new MutationObserver(qc, o).mutate({ task: list[2], toProjectId: "P", slot: { afterId: "a" } });
    await flush();
    expect(vi.mocked(moveTask)).toHaveBeenCalledTimes(1);
    first.resolve(okResult({ task_id: "c", project_id: "P", position: "0" }));
    await Promise.all([p1, p2]);
    expect(vi.mocked(moveTask)).toHaveBeenCalledTimes(2);
    expect(vi.mocked(moveTask).mock.calls[1][1]).toEqual({ projectId: "P", afterId: "a" });
  });

  it("a write queued behind another never goes out once the session belongs to someone else", async () => {
    const qc = testClient();
    const key = qk.projectTasks(U, "P", ALL_TIME_WINDOW);
    const list = [t("a", "P"), t("b", "P"), t("c", "P")];
    qc.setQueryData(key, list);
    const first = deferred<ReturnType<typeof okResult>>();
    vi.mocked(moveTask).mockReturnValueOnce(first.promise as never);
    const o = moveTaskOptions(qc, U);
    const p1 = new MutationObserver(qc, o).mutate({ task: list[2], toProjectId: "P", slot: { beforeId: "a" } });
    const p2 = new MutationObserver(qc, o).mutate({ task: list[2], toProjectId: "P", slot: { afterId: "a" } }).catch((e) => e);
    await flush();
    vi.mocked(signedInUserId).mockReturnValue("someone-else");
    first.resolve(okResult({ task_id: "c", project_id: "P", position: "0" }));
    await p1;
    const err = await p2;
    expect(err).toMatchObject({ failure: { kind: "forbidden" } });
    expect(vi.mocked(moveTask)).toHaveBeenCalledTimes(1);
  });

  it("a failed move whose card moved again since leaves the newer placement alone", async () => {
    const qc = testClient();
    const P = qk.projectTasks(U, "P", ALL_TIME_WINDOW);
    const Q = qk.projectTasks(U, "Q", ALL_TIME_WINDOW);
    const R = qk.projectTasks(U, "R", ALL_TIME_WINDOW);
    qc.setQueryData(P, [t("a", "P"), t("b", "P")]);
    qc.setQueryData(Q, [t("x", "Q")]);
    qc.setQueryData(R, [t("y", "R")]);
    const d1 = deferred<ReturnType<typeof failResult>>();
    const d2 = deferred<ReturnType<typeof okResult>>();
    vi.mocked(moveTask).mockReturnValueOnce(d1.promise as never).mockReturnValueOnce(d2.promise as never);
    const o = moveTaskOptions(qc, U);
    const p1 = new MutationObserver(qc, o).mutate({ task: t("a", "P"), toProjectId: "Q", slot: {} }).catch(() => {});
    await flush();
    const p2 = new MutationObserver(qc, o).mutate({ task: { ...t("a", "Q"), assignee_id: null } as ProjectTask, toProjectId: "R", slot: {} });
    await flush();
    d1.resolve(failResult());
    await p1;
    // the newer move to R stands; P doesn't get the card back
    expect(ids(qc.getQueryData(P))).toEqual(["b"]);
    expect(ids(qc.getQueryData(R))).toEqual(["a", "y"]);
    d2.resolve(okResult({ task_id: "a", project_id: "R", position: "0" }));
    await p2;
  });

  it("a failed move goes back between the same cards when other cards changed meanwhile", async () => {
    const qc = testClient();
    const key = qk.projectTasks(U, "P", ALL_TIME_WINDOW);
    qc.setQueryData(key, [t("a", "P"), t("b", "P"), t("c", "P")]);
    const d = deferred<ReturnType<typeof failResult>>();
    vi.mocked(moveTask).mockReturnValue(d.promise as never);
    const p = new MutationObserver(qc, moveTaskOptions(qc, U)).mutate({ task: t("b", "P"), toProjectId: "P", slot: { beforeId: "c" } }).catch(() => {});
    await flush();
    expect(ids(qc.getQueryData(key))).toEqual(["a", "c", "b"]);
    // a new card arrives at the top meanwhile
    qc.setQueryData<ProjectTask[]>(key, (cur) => [t("n", "P"), ...cur!]);
    d.resolve(failResult());
    await p;
    expect(ids(qc.getQueryData(key))).toEqual(["n", "a", "b", "c"]);
  });

  it("a move settling while an earlier refresh is still running gets its own refresh", async () => {
    const qc = testClient();
    qc.setQueryData(qk.projectTasks(U, "P", ALL_TIME_WINDOW), [t("a", "P"), t("b", "P")]);
    qc.setQueryData(qk.projectTasks(U, "R", ALL_TIME_WINDOW), [t("x", "R"), t("y", "R")]);
    vi.mocked(moveTask)
      .mockResolvedValueOnce(okResult({ task_id: "b", project_id: "P", position: "0" }) as never)
      .mockResolvedValueOnce(okResult({ task_id: "y", project_id: "R", position: "0" }) as never);
    const refresh = deferred<void>();
    const spy = vi.spyOn(qc, "invalidateQueries").mockImplementationOnce(() => refresh.promise);
    const o = moveTaskOptions(qc, U);
    const p1 = new MutationObserver(qc, o).mutate({ task: t("b", "P"), toProjectId: "P", slot: { beforeId: "a" } });
    await flush();
    await flush();
    // P's refresh is still running when R's move settles
    await new MutationObserver(qc, o).mutate({ task: t("y", "R"), toProjectId: "R", slot: { beforeId: "x" } });
    expect(spy.mock.calls.map((c) => c[0]?.queryKey)).toEqual(expect.arrayContaining([qk.projectTasksOf(U, "R")]));
    refresh.resolve();
    await p1;
  });

  it("overlapping moves on different boards refresh every board they touched, once both end", async () => {
    const qc = testClient();
    qc.setQueryData(qk.projectTasks(U, "P", ALL_TIME_WINDOW), [t("a", "P"), t("b", "P")]);
    qc.setQueryData(qk.projectTasks(U, "R", ALL_TIME_WINDOW), [t("x", "R"), t("y", "R")]);
    const d1 = deferred<ReturnType<typeof okResult>>();
    const d2 = deferred<ReturnType<typeof okResult>>();
    vi.mocked(moveTask).mockReturnValueOnce(d1.promise as never).mockReturnValueOnce(d2.promise as never);
    const spy = vi.spyOn(qc, "invalidateQueries");
    const o = moveTaskOptions(qc, U);
    const p1 = new MutationObserver(qc, o).mutate({ task: t("b", "P"), toProjectId: "P", slot: { beforeId: "a" } });
    const p2 = new MutationObserver(qc, o).mutate({ task: t("y", "R"), toProjectId: "R", slot: { beforeId: "x" } });
    await flush();
    d1.resolve(okResult({ task_id: "b", project_id: "P", position: "0" }));
    await p1;
    expect(spy).not.toHaveBeenCalled();
    d2.resolve(okResult({ task_id: "y", project_id: "R", position: "0" }));
    await p2;
    const keys = spy.mock.calls.map((c) => c[0]?.queryKey);
    expect(keys).toEqual(expect.arrayContaining([qk.projectTasksOf(U, "P"), qk.projectTasksOf(U, "R")]));
  });
});

describe("FEAT-15 save board filters", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(signedInUserId).mockReturnValue(U);
  });
  const next: BoardFilters = { filters: { ...DEFAULT_BOARD_FILTERS.filters, priority: ["High"] }, sort: "due" };

  it("shows the new filters at once and keeps the server's answer", async () => {
    const qc = testClient();
    const key = qk.boardFilters(U, "P");
    qc.setQueryData(key, DEFAULT_BOARD_FILTERS);
    const d = deferred<ReturnType<typeof okResult<BoardFilters>>>();
    vi.mocked(putBoardFilters).mockReturnValue(d.promise as never);
    const p = new MutationObserver(qc, saveBoardFiltersOptions(qc, U)).mutate({ projectId: "P", value: next });
    await flush();
    expect(qc.getQueryData(key)).toEqual(next);
    d.resolve(okResult(next));
    await p;
    expect(qc.getQueryData(key)).toEqual(next);
  });

  it("puts the saved filters back on failure", async () => {
    const qc = testClient();
    const key = qk.boardFilters(U, "P");
    qc.setQueryData(key, DEFAULT_BOARD_FILTERS);
    vi.mocked(putBoardFilters).mockResolvedValue(failResult() as never);
    await new MutationObserver(qc, saveBoardFiltersOptions(qc, U)).mutate({ projectId: "P", value: next }).catch(() => {});
    expect(qc.getQueryData(key)).toEqual(DEFAULT_BOARD_FILTERS);
  });

  it("a failed save after a refetch puts back the refetched filters, not an older save", async () => {
    const qc = testClient();
    const key = qk.boardFilters(U, "P");
    qc.setQueryData(key, DEFAULT_BOARD_FILTERS);
    vi.mocked(putBoardFilters).mockResolvedValueOnce(okResult(next) as never).mockResolvedValueOnce(failResult() as never);
    const o = saveBoardFiltersOptions(qc, U);
    await new MutationObserver(qc, o).mutate({ projectId: "P", value: next });
    // newer settings arrive (another tab or device), then a later edit fails
    const fromElsewhere: BoardFilters = { ...next, sort: "priority" };
    qc.setQueryData(key, fromElsewhere);
    await new MutationObserver(qc, o).mutate({ projectId: "P", value: DEFAULT_BOARD_FILTERS }).catch(() => {});
    expect(qc.getQueryData(key)).toEqual(fromElsewhere);
  });

  it("saves one board's filters in order; an older failure doesn't undo a newer edit", async () => {
    const qc = testClient();
    const key = qk.boardFilters(U, "P");
    qc.setQueryData(key, DEFAULT_BOARD_FILTERS);
    const newer: BoardFilters = { ...next, sort: "priority" };
    const first = deferred<ReturnType<typeof failResult>>();
    vi.mocked(putBoardFilters).mockReturnValueOnce(first.promise as never).mockResolvedValueOnce(okResult(newer) as never);
    const o = saveBoardFiltersOptions(qc, U);
    const p1 = new MutationObserver(qc, o).mutate({ projectId: "P", value: next }).catch(() => {});
    const p2 = new MutationObserver(qc, o).mutate({ projectId: "P", value: newer });
    await flush();
    expect(vi.mocked(putBoardFilters)).toHaveBeenCalledTimes(1);
    expect(qc.getQueryData(key)).toEqual(newer);
    first.resolve(failResult());
    await Promise.all([p1, p2]);
    expect(vi.mocked(putBoardFilters)).toHaveBeenCalledTimes(2);
    expect(qc.getQueryData(key)).toEqual(newer);
  });
});
