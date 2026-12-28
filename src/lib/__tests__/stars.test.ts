import { describe, expect, it } from "vitest";
import { DEFAULT_BOARD_FILTERS, boardView, dropOnto, dropWithin, pinnedKeyboardSlots } from "../boards";
import {
  STAR_PREVIEW,
  applyStar,
  editorStarNote,
  groupByProject,
  nextStarView,
  pinStarred,
  pinnedView,
  starKeyOf,
  starLabel,
  starViewOf,
} from "../stars";

const r = (task_id: string, starred = false, template_id: string | null = null) => ({ task_id, starred, template_id });
const ids = (l: readonly { task_id: string }[]) => l.map((t) => t.task_id).join("");

describe("FEAT-22 pinning", () => {
  it("starred rows come first and the sort holds inside both blocks", () => {
    expect(ids(pinStarred([r("a"), r("b", true), r("c"), r("d", true)]))).toBe("bdac");
  });

  it("folds only past seven starred rows, and counts them all", () => {
    const seven = Array.from({ length: STAR_PREVIEW }, (_, i) => r(`${i}`, true));
    expect(pinnedView(seven, false)).toMatchObject({ toggle: null, total: 7 });
    const nine = [...seven, r("7", true), r("8", true), r("x")];
    const folded = pinnedView(nine, false);
    expect([folded.starred.length, folded.total, folded.toggle, ids(folded.rest)]).toEqual([7, 9, "Show all", "x"]);
    expect(pinnedView(nine, true)).toMatchObject({ toggle: "Show fewer" });
    expect(pinnedView(nine, true).starred).toHaveLength(9);
    expect(pinnedView(nine, false, Infinity).starred).toHaveLength(9);
  });

  it("the slide key changes with the stars, not with the order", () => {
    expect(starKeyOf([r("a", true), r("b", true)])).toBe(starKeyOf([r("b", true), r("c"), r("a", true)]));
    expect(starKeyOf([r("a", true)])).not.toBe(starKeyOf([r("a")]));
  });
});

describe("FEAT-22 the optimistic star", () => {
  it("changes the task only, and keeps the same array when nothing changes", () => {
    const list = [r("a"), r("b")];
    expect(applyStar(list, { taskId: "a", templateId: null, to: true })).toEqual([r("a", true), r("b")]);
    expect(applyStar(list, { taskId: "a", templateId: null, to: false })).toBe(list);
    expect(applyStar(undefined, { taskId: "a", templateId: null, to: true })).toBeUndefined();
  });

  it("changes every copy of a repeating task, in either row shape", () => {
    const series = { ...r("c"), template_id: null, repeat: { template_id: "T" } };
    const out = applyStar([r("a", false, "T"), r("b", false, "T"), series, r("d", false, "U")], { taskId: "a", templateId: "T", to: true });
    expect(out?.map((t) => t.starred)).toEqual([true, true, true, false]);
  });
});

describe("FEAT-22 words, tabs and groups", () => {
  it("labels, the editor's note and the remembered tab", () => {
    expect(starLabel(false, "Pay rent")).toBe("Star Pay rent");
    expect(starLabel(true, "Pay rent")).toBe("Unstar Pay rent");
    expect(editorStarNote("Launch")).toBe("Starred · stays at the top of Today and Launch");
    expect(editorStarNote(null)).toBe("Starred · stays at the top of Today");
    expect([starViewOf("starred"), starViewOf("bogus"), starViewOf(null)]).toEqual(["starred", "all", "all"]);
  });

  it("arrow keys wrap around the tabs", () => {
    expect([nextStarView("all", "ArrowLeft"), nextStarView("everywhere", "ArrowRight"), nextStarView("starred", "Home"), nextStarView("all", "s")]).toEqual([
      "everywhere",
      "all",
      "all",
      null,
    ]);
  });

  it("groups by project in the order given; no project is its own group", () => {
    const g = groupByProject([
      { task_id: "1", project_id: "P", project_title: "Launch" },
      { task_id: "2", project_id: "Q", project_title: " " },
      { task_id: "3", project_id: "P", project_title: "Launch" },
      { task_id: "4", project_id: null, project_title: null },
    ]);
    expect(g.map((x) => [x.title, ids(x.rows)])).toEqual([
      ["Launch", "13"],
      ["Untitled project", "2"],
      ["No project", "4"],
    ]);
  });
});

describe("FEAT-22 boards", () => {
  const drawn = [r("a", true), r("b", true), r("c"), r("d"), r("e")];

  it("a column pins its starred cards after sorting", () => {
    const base = { title: "", status: "Pending" as const, priority: "Low" as const, assignee_id: null, subInstances: [] };
    const cards = [
      { ...base, ...r("a"), due_date: "2026-12-01T00:00:00.000Z" },
      { ...base, ...r("b", true), due_date: "2026-12-05T00:00:00.000Z" },
      { ...base, ...r("c", true), due_date: "2026-12-03T00:00:00.000Z" },
    ];
    const ctx = { now: new Date("2026-11-30T00:00:00.000Z"), tz: "UTC", userId: "u" };
    expect(ids(boardView(cards, { ...DEFAULT_BOARD_FILTERS, sort: "due" }, ctx).open)).toBe("cba");
  });

  it("keyboard moves stop at the edge of the pinned block", () => {
    const slots = pinnedKeyboardSlots(drawn);
    expect(slots.get("b")).toEqual({ up: { afterId: "a" }, down: null });
    expect(slots.get("c")).toEqual({ up: null, down: { beforeId: "d" } });
  });

  it("a drop inside a board reorders within a block and refuses to cross it", () => {
    expect(dropWithin(drawn, "c", "e")).toEqual({ slot: { beforeId: "e" } });
    expect(dropWithin(drawn, "e", "c")).toEqual({ slot: { afterId: "c" } });
    expect(dropWithin(drawn, "e", "d")).toEqual({ slot: { beforeId: "c" } });
    expect(dropWithin(drawn, "a", "b")).toEqual({ slot: { beforeId: "b" } });
    expect(dropWithin(drawn, "a", "d")).toEqual({ edge: true });
    expect(dropWithin(drawn, "c", "c")).toBeNull();
  });

  it("a drop on another board lands in the card's own block", () => {
    expect(dropOnto(drawn, r("x"), "d")).toEqual({ beforeId: "c" });
    expect(dropOnto(drawn, r("x"), "a")).toEqual({ afterId: "c" });
    expect(dropOnto(drawn, r("x"), null)).toEqual({ beforeId: "e" });
    expect(dropOnto(drawn, r("x", true), "d")).toEqual({ beforeId: "b" });
    expect(dropOnto(drawn, r("x", true), "a")).toEqual({ afterId: "a" });
    expect(dropOnto([], r("x"), null)).toEqual({});
  });
});
