import { describe, expect, it } from "vitest";
import type { Tag } from "@/app/contracts/responses";
import {
  cleanTagName,
  countTags,
  filterButtonText,
  filterOf,
  filterWords,
  matchTags,
  namedTags,
  newTagName,
  nextTagColor,
  passesTags,
  sameTags,
  tagNameProblem,
  taggedSummary,
  tagsLabel,
  tagsOfRow,
  withFilter,
} from "../tags";

const tag = (id: string, name: string, color: Tag["color"] = "orange"): Tag => ({ id, name, color, count: 1 });
const ALL = [tag("d", "Deep work", "purple"), tag("e", "errand"), tag("h", "home", "teal"), tag("m", "money", "green")];

describe("FEAT-26 tag rules", () => {
  it("names: cleaned, checked, and unique whatever the case", () => {
    expect(cleanTagName("  # Deep   work ")).toBe("Deep work");
    expect(newTagName("groceries", ALL)).toBe("groceries");
    expect(newTagName("ERRAND", ALL)).toBeNull();
    expect(newTagName("a/b", ALL)).toBeNull();
    expect(tagNameProblem("Home", ALL)).toMatch(/already/);
    expect(tagNameProblem("--", ALL)).toMatch(/1 to 30/);
    expect(tagNameProblem("house", ALL)).toBeNull();
    expect(sameTags(["errand", "Home"], ["home", "ERRAND"])).toBe(true);
    expect(sameTags(["errand"], ["errand", "home"])).toBe(false);
  });

  it("a new tag takes the first unused color, then the least used; two new ones differ", () => {
    expect(nextTagColor([])).toBe("orange");
    expect(nextTagColor(["orange", "purple"])).toBe("teal");
    expect(nextTagColor(["orange", "teal", "purple", "blue", "green", "red", "yellow", "gray", "orange"])).toBe("teal");
    expect(namedTags(["ERRAND", "groceries", "garden"], ALL)).toEqual([
      { name: "errand", color: "orange", isNew: false },
      { name: "groceries", color: "blue", isNew: true },
      { name: "garden", color: "red", isNew: true },
    ]);
  });

  it("a row shows my tags by name and skips ids that are gone", () => {
    const tags = tagsOfRow({ tags: ["h", "gone", "e"] }, ALL);
    expect(tags.map((t) => t.name)).toEqual(["errand", "home"]);
    expect(tagsLabel(tags)).toBe("Tags: errand, home.");
    expect(tagsOfRow({}, ALL)).toEqual([]);
  });

  it("the filter: has all, has any, counts, words", () => {
    const rows = [{ tags: ["e"] }, { tags: ["e", "h"] }, { tags: [] }, {}];
    const both = { tags: ["e", "h"], match: "all" as const };
    expect(rows.filter((r) => passesTags(r, both))).toHaveLength(1);
    expect(rows.filter((r) => passesTags(r, { ...both, match: "any" }))).toHaveLength(2);
    expect(rows.filter((r) => passesTags(r, { tags: [], match: "all" }))).toHaveLength(4);
    expect([...countTags(rows)]).toEqual([["e", 2], ["h", 1]]);
    expect(filterButtonText({ tags: [], match: "all" }, ALL)).toBe("Tags");
    expect(filterButtonText({ tags: ["e"], match: "all" }, ALL)).toBe("Tags: errand");
    expect(filterButtonText(both, ALL)).toBe("Tags: errand +1");
    expect(filterWords(both, ALL)).toBe("#errand and #home");
    expect(filterWords({ tags: ["e", "h", "m"], match: "any" }, ALL)).toBe("#errand, #home or #money");
  });

  it("a saved filter forgets deleted tags, and an empty one is dropped", () => {
    const saved = [{ list: "today", tags: ["e", "gone"], match: "any" as const }];
    expect(filterOf(saved, "today", ALL)).toEqual({ tags: ["e"], match: "any" });
    expect(filterOf([{ list: "today", tags: ["gone"], match: "any" }], "today", ALL).tags).toEqual([]);
    expect(filterOf(saved, "other", ALL).tags).toEqual([]);
    expect(withFilter(saved, { list: "today", tags: [], match: "all" })).toEqual([]);
    expect(withFilter(saved, { list: "b", tags: ["e"], match: "all" })).toHaveLength(2);
  });

  it("search puts names that start with it first; the tagged view counts projects", () => {
    expect(matchTags("#e", ALL).map((t) => t.name)).toEqual(["errand", "Deep work", "home", "money"]);
    expect(taggedSummary([{ project_id: "a" }, { project_id: "b" }, { project_id: null }])).toBe("3 tasks in 2 projects");
    expect(taggedSummary([{ project_id: null }])).toBe("1 task");
  });
});
