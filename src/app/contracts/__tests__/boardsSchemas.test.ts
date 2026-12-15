import { describe, expect, it } from "vitest";
import contract from "../api-contract.json";
import boardFiltersFixture from "../__fixtures__/board-filters.json";
import taskPositionFixture from "../__fixtures__/task-position.json";
import tasksByProjectFixture from "../__fixtures__/tasks-by-project.json";
import preferencesFixture from "../__fixtures__/preferences.json";
import {
  BOARD_ASSIGNEE_FILTERS,
  BOARD_DUE_FILTERS,
  BOARD_QUERY_MAX,
  BOARD_SORTS,
  BOARD_STATUS_FILTERS,
  DASHBOARD_MODES,
} from "../enums";
import { MoveTaskRequestSchema, PutBoardFiltersRequestSchema, UpdatePreferencesRequestSchema } from "../requests";
import {
  BoardFilterSetSchema,
  BoardFiltersSchema,
  MovedTaskSchema,
  NotificationPreferencesSchema,
  ProjectTaskSchema,
} from "../responses";

const B = contract.boards;
const keys = (schema: { shape: Record<string, unknown> }) => Object.keys(schema.shape).sort();

describe("FEAT-15 boards match the contract's boards section", () => {
  it("enums and the search limit", () => {
    expect([...DASHBOARD_MODES]).toEqual(contract.dashboardModes);
    expect([...BOARD_SORTS]).toEqual(B.sorts);
    expect([...BOARD_STATUS_FILTERS]).toEqual(B.filterStatuses);
    expect([...BOARD_DUE_FILTERS]).toEqual(B.dueFilters);
    expect([...BOARD_ASSIGNEE_FILTERS]).toEqual(B.assigneeFilters);
    expect(BOARD_QUERY_MAX).toBe(B.queryMax);
  });

  it("schemas have exactly the contract's fields", () => {
    expect(keys(MovedTaskSchema)).toEqual([...B.fields.moved].sort());
    expect(keys(BoardFiltersSchema)).toEqual([...B.fields.saved].sort());
    expect(keys(BoardFilterSetSchema)).toEqual([...B.fields.filterSet].sort());
    expect(keys(MoveTaskRequestSchema)).toEqual([...B.fields.moveBody].sort());
    for (const f of [...contract.tasks.fields.board, ...contract.tasks.fields.projectRow]) {
      expect(keys(ProjectTaskSchema)).toContain(f);
    }
    expect(keys(NotificationPreferencesSchema)).toContain("dashboardMode");
  });

  it("the BE fixtures parse", () => {
    expect(MovedTaskSchema.parse(taskPositionFixture.data).position).toBe("G");
    const saved = BoardFiltersSchema.parse(boardFiltersFixture.data);
    expect(saved.sort).toBe("due");
    expect(PutBoardFiltersRequestSchema.safeParse(saved).success).toBe(true);
    const rows = ProjectTaskSchema.array().parse(tasksByProjectFixture);
    expect(rows[0].position).toBeNull();
    expect(rows[0].subInstances).toHaveLength(1);
    expect(NotificationPreferencesSchema.parse(preferencesFixture.data).dashboardMode).toBeNull();
  });

  it("an older backend's rows still parse, with the board fields defaulted", () => {
    const old: Record<string, unknown> = { ...(tasksByProjectFixture[0] as Record<string, unknown>) };
    delete old.position;
    delete old.subInstances;
    const row = ProjectTaskSchema.parse(old);
    expect(row.position).toBeNull();
    expect(row.subInstances).toEqual([]);
  });

  it("requests reject what the BE rejects", () => {
    expect(MoveTaskRequestSchema.safeParse({ projectId: "" }).success).toBe(false);
    expect(MoveTaskRequestSchema.safeParse({ projectId: "p", beforeId: "t" }).success).toBe(true);
    const tooLong = { filters: { status: [], priority: [], due: [], assignee: "anyone", q: "x".repeat(B.queryMax + 1) }, sort: "manual" };
    expect(PutBoardFiltersRequestSchema.safeParse(tooLong).success).toBe(false);
    expect(UpdatePreferencesRequestSchema.safeParse({ dashboardMode: "bulletin" }).success).toBe(true);
    expect(UpdatePreferencesRequestSchema.safeParse({ dashboardMode: "grid" }).success).toBe(false);
  });
});
