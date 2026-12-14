vi.mock("@/app/api/taskRequests", () => ({ moveTask: vi.fn() }));
vi.mock("@/app/api/projectsRequests", () => ({ putBoardFilters: vi.fn(), getBoardFilters: vi.fn() }));

import { MutationObserver } from "@tanstack/react-query";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { moveTask } from "@/app/api/taskRequests";
import { putBoardFilters } from "@/app/api/projectsRequests";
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
  beforeEach(() => vi.clearAllMocks());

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
    expect(vi.mocked(moveTask)).toHaveBeenCalledWith("c", { projectId: "P", afterId: "b" });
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
      qk.projects(U),
    ]);
  });
});

describe("FEAT-15 save board filters", () => {
  beforeEach(() => vi.clearAllMocks());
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
});
