import { describe, expect, it } from "vitest";
import {
  SORT_COPY,
  dropPlace,
  mergeOrder,
  moveInGroup,
  placesOf,
  sortSummary,
  sortTasks,
  undatedLabel,
  withSort,
  type SortGroup,
  type SortRow,
} from "../taskSort";
import type { ListSort } from "@/app/contracts/responses";

let n = 0;
const row = (task_id: string, p: Partial<SortRow> = {}): SortRow => ({
  task_id,
  title: task_id,
  priority: "Low",
  due_date: null,
  createdAt: new Date(Date.UTC(2026, 0, 1, 0, n++)).toISOString(),
  ...p,
});
const by = (field: ListSort["field"], dir: ListSort["dir"] = "asc", order: string[] = []): ListSort => ({ list: "today", field, dir, order });
const ids = (rows: SortRow[]) => rows.map((r) => r.task_id).join("");
const D1 = "2026-12-01T09:00:00.000Z";
const D2 = "2026-12-02T09:00:00.000Z";

describe("FEAT-23 sorting a list", () => {
  it("due: undated last both ways, the newest undated first", () => {
    const rows = [row("a"), row("b", { due_date: D2 }), row("c", { due_date: D1 }), row("d")];
    expect(ids(sortTasks(rows, by("due")))).toBe("cbda");
    expect(ids(sortTasks(rows, by("due", "desc")))).toBe("bcda");
  });

  it("no saved sort: by due date, ties and undated tasks in the list's own order", () => {
    const rows = [row("a"), row("b"), row("c", { due_date: D1 }), row("d", { due_date: D1 })];
    expect(ids(sortTasks(rows, null))).toBe("cdab");
  });

  it("priority: ties by due date, then title", () => {
    const rows = [
      row("a", { priority: "High", title: "Zed", due_date: D2 }),
      row("b", { priority: "Low" }),
      row("c", { priority: "High", title: "beta", due_date: D1 }),
      row("d", { priority: "High", title: "Alpha", due_date: D1 }),
      row("e", { priority: "Medium" }),
    ];
    expect(ids(sortTasks(rows, by("priority", "desc")))).toBe("dcaeb");
    expect(ids(sortTasks(rows, by("priority", "asc")))).toBe("bedca");
  });

  it("title ignores case and reads numbers", () => {
    const rows = [row("a", { title: "b 10" }), row("b", { title: "B 9" }), row("c", { title: "ápple" }), row("d", { title: "Zoo" })];
    expect(ids(sortTasks(rows, by("title")))).toBe("cbad");
    expect(ids(sortTasks(rows, by("title", "desc")))).toBe("dabc");
  });

  it("newest and oldest", () => {
    const rows = [row("b"), row("c"), row("d")];
    expect(ids(sortTasks(rows, by("newest", "desc")))).toBe("dcb");
    expect(ids(sortTasks(rows, by("newest", "asc")))).toBe("bcd");
  });

  it("manual: the saved order, tasks new to it on top (newest first)", () => {
    const rows = [row("a"), row("b"), row("c"), row("x"), row("y")];
    expect(ids(sortTasks(rows, by("manual", "asc", ["c", "gone", "a", "b"])))).toBe("yxcab");
  });

  it("the words", () => {
    expect(sortSummary(by("due"))).toBe("Due date · soonest first");
    expect(sortSummary(by("title"))).toBe("Title · A to Z");
    expect(sortSummary(by("priority", "desc"))).toBe("Priority · high first");
    expect(sortSummary(by("manual"))).toBe("Manual");
  });

  it("the undated label", () => {
    const some = [row("a", { due_date: D1 }), row("b")];
    expect(undatedLabel(some, "due")).toBe(SORT_COPY.noDueLast);
    expect(undatedLabel([some[1]], "due")).toBe(SORT_COPY.noDue);
    expect(undatedLabel([some[0]], "due")).toBeNull();
    expect(undatedLabel(some, "title")).toBeNull();
  });
});

describe("FEAT-23 moving a task", () => {
  const groups: SortGroup<SortRow>[] = [
    { key: "starred", label: "Starred", rows: [row("a"), row("b")] },
    { key: "rest", label: "Everything else", rows: [row("c"), row("d"), row("e")] },
  ];
  const places = placesOf(groups);

  it("moves inside its own group only", () => {
    expect(moveInGroup(groups, "e", 0)).toEqual({ ids: ["a", "b", "e", "c", "d"], position: 1 });
    expect(moveInGroup(groups, "a", 1)?.ids).toEqual(["b", "a", "c", "d", "e"]);
    expect(moveInGroup(groups, "b", 9)).toBeNull();
    expect(moveInGroup(groups, "c", -1)).toBeNull();
    expect(moveInGroup(groups, "nope", 0)).toBeNull();
  });

  it("a drop on the other group is an edge", () => {
    expect(dropPlace(places, "c", "e")).toBe(2);
    expect(dropPlace(places, "c", "b")).toBe("edge");
    expect(dropPlace(places, "c", "c")).toBeNull();
    expect(dropPlace(places, "c", null)).toBeNull();
  });

  it("tasks that aren't on screen keep their place in the saved order", () => {
    expect(mergeOrder(["b", "a"], [])).toEqual(["b", "a"]);
    expect(mergeOrder(["c", "a", "b"], ["x", "a", "y", "z", "b", "c"])).toEqual(["x", "c", "a", "y", "z", "b"]);
  });

  it("replaces one list's sort", () => {
    const today = by("title");
    const other = { ...by("newest"), list: "starred-everywhere" };
    expect(withSort([today, other], by("due"))).toEqual([other, by("due")]);
    expect(withSort(undefined, today)).toEqual([today]);
  });
});
