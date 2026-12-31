import { describe, expect, it } from "vitest";
import type { Tag } from "@/app/contracts/responses";
import type { ITask } from "@/app/interface/ITask";
import {
  assignTarget,
  bulkDues,
  copiesNote,
  deleteLabel,
  deleteRepeatNote,
  deleteTitle,
  dueSections,
  movedText,
  partText,
  planDone,
  planDue,
  planMove,
  planTags,
  priorityNow,
  rangeOf,
  starTo,
  tagCountsOf,
} from "../bulk";

// Friday, Jan 1 2027, 10:00 here.
const NOW = new Date(2027, 0, 1, 10);
const at = (d: number, h = 23, m = 59) => new Date(2027, 0, 1 + d, h, m).toISOString();
const task = (task_id: string, o: Partial<ITask> = {}) => ({ task_id, title: task_id, status: "Pending", priority: "Medium", due_date: null, ...o }) as ITask;
const repeat = (due_today: boolean) => ({ template_id: "T", due_today, occurrence_date: "2027-01-01" }) as ITask["repeat"];
const ids = (rows: readonly ITask[]) => rows.map((t) => t.task_id);
const TAGS = ["errand", "home", "money", "work", "calm", "five", "six", "seven", "eight", "nine", "ten", "more"].map((name) => ({ id: `id-${name}`, name })) as Tag[];

describe("FEAT-28 what each action changes", () => {
  it("Done leaves finished ones and repeats that aren't due today", () => {
    const p = planDone([task("a"), task("b", { status: "Complete" }), task("c", { repeat: repeat(false) }), task("d", { repeat: repeat(true) })]);
    expect(ids(p.todo)).toEqual(["a", "d"]);
    expect(p.why).toBe("2 skipped: done already, or not due today.");
    expect(planDone([task("a")]).why).toBeNull();
  });

  it("Due date leaves a series, and a single copy of one moves alone", () => {
    const rows = [task("a"), task("s", { template_id: "T", repeat: repeat(true) }), task("c", { template_id: "T" })];
    const p = planDue(rows);
    expect(ids(p.todo)).toEqual(["a", "c"]);
    expect(p.why).toMatch(/^1 repeating task keeps its date/);
    expect(copiesNote(p.todo)).toMatch(/^1 repeating task: only this one moves/);
    expect(copiesNote([task("a")])).toBeNull();
  });

  it("Move leaves repeats and other people's tasks", () => {
    const p = planMove([task("a", { user_id: "me" }), task("b", { user_id: "you" }), task("c", { template_id: "T", user_id: "me" })], "me");
    expect(ids(p.todo)).toEqual(["a"]);
    expect(p.why).toBe("2 can’t move: repeating, or made by someone else.");
  });

  it("Assign needs one shared project", () => {
    expect(assignTarget([task("a")]).projectId).toBeNull();
    expect(assignTarget([task("a", { project_id: "P" }), task("b", { project_id: "Q" })]).why).toMatch("2 projects");
    expect(assignTarget([task("a", { project_id: "P" })], false).projectId).toBeNull();
    expect(assignTarget([task("a", { project_id: "P" }), task("r", { project_id: "P", template_id: "T" })], true)).toMatchObject({ projectId: "P", why: expect.stringMatching(/^1 skipped/) });
  });

  it("Tags are added and taken off, the others stay, and a full task is skipped", () => {
    const full = TAGS.slice(1, 11).map((t) => t.id);
    const rows = [task("a", { tags: ["id-home"] }), task("b", { tags: ["id-errand", "id-money"] }), task("f", { tags: full }), task("same", { tags: ["id-errand"] })];
    const p = planTags(rows, { add: ["errand"], remove: ["money"] }, TAGS);
    expect(p.namesFor.get("a")).toEqual(["home", "errand"]);
    expect(p.namesFor.get("b")).toEqual(["errand"]);
    expect(ids(planTags(rows, { add: ["errand", "more"], remove: [] }, TAGS).left)).toEqual(["f"]);
    expect(p.namesFor.has("same")).toBe(false);
    expect(tagCountsOf(rows.slice(0, 2), TAGS).get("home")).toBe(1);
  });

  it("Star takes the stars off only when all have one", () => {
    expect(starTo([task("a", { starred: true }), task("b")])).toBe(true);
    expect(starTo([task("a", { starred: true })])).toBe(false);
  });
});

describe("FEAT-28 the dates", () => {
  const pick = (tasks: ITask[], key: string) => bulkDues(tasks, NOW, "UTC").find((d) => d.key === key)!;
  it("Tomorrow leads when all are late", () => {
    expect(bulkDues([task("a", { due_date: at(-1) })], NOW)[0].key).toBe("tomorrow");
    expect(bulkDues([task("a", { due_date: at(-1) }), task("b")], NOW)[0].key).toBe("today");
  });
  it("keeps the time of each task", () => {
    expect(pick([], "tomorrow").due(task("a", { due_date: at(-3, 9, 30) }))).toBe(at(1, 9, 30));
    expect(pick([], "monday").due(task("a", { due_date: at(0, 9, 30) }))).toBe(at(3, 9, 30));
    expect(pick([], "none").due(task("a", { due_date: at(0) }))).toBeNull();
    expect(pick([], "shift").due(task("a"))).toBeNull();
  });
  it("on a Monday, Next Monday is a week away", () => {
    const monday = new Date(2027, 0, 4, 10);
    expect(bulkDues([], monday).find((d) => d.key === "monday")!.due(task("a", { due_date: at(3, 9, 0) }))).toBe(at(10, 9, 0));
  });
});

describe("FEAT-28 the words", () => {
  it("counts, parts and deletes", () => {
    expect(priorityNow([task("a"), task("b", { priority: "High" }), task("c")])).toBe("Now: 2 Medium, 1 High");
    expect(partText(11, 12)).toBe("11 of 12 saved · 1 couldn’t save");
    expect(partText(0, 1)).toBe("Couldn’t save 1 task");
    expect([deleteLabel(7, 10), deleteLabel(3, 3)]).toEqual(["Delete 7 of 10", "Delete"]);
    expect(deleteTitle(3, 3)).toBe("Move 3 tasks to Trash?");
    expect([movedText(1, null), movedText(2, null), movedText(2, "Home")]).toEqual(["1 task moved out of its project", "2 tasks moved out of their project", "2 tasks moved to Home"]);
  });
  it("says the series goes on", () => {
    expect(deleteRepeatNote([task("a")], NOW)).toBeNull();
    expect(deleteRepeatNote([task("Water", { template_id: "T", repeat: repeat(true) })], NOW)).toMatch(/of “Water” is deleted. The series keeps going/);
  });
});

describe("FEAT-28 picking", () => {
  it("a range goes either way, and starts again when its first row is gone", () => {
    const order = ["a", "b", "c", "d"];
    expect(rangeOf(order, "b", "d")).toEqual(["b", "c", "d"]);
    expect(rangeOf(order, "d", "b")).toEqual(["b", "c", "d"]);
    expect(rangeOf(order, "gone", "b")).toEqual(["b"]);
    expect(rangeOf(order, "a", "gone")).toEqual([]);
  });
  it("Today is split by day, without empty parts", () => {
    const s = dueSections([task("n"), task("l", { due_date: at(-1) }), task("t", { due_date: at(0) }), task("m", { due_date: at(1) })], NOW);
    expect(s.map((g) => [g.label, ids(g.rows)])).toEqual([
      ["Overdue", ["l"]],
      ["Today", ["t"]],
      ["Tomorrow", ["m"]],
      ["No date", ["n"]],
    ]);
  });
});
