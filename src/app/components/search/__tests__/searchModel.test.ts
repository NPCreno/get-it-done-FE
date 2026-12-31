import { describe, expect, it } from "vitest";
import contract from "@/app/contracts/api-contract.json";
import { SearchResultSchema, type SearchResult } from "@/app/contracts/responses";
import {
  SEARCH_PAGES,
  SEARCH_RULES,
  buildItems,
  findLinkedTask,
  isOpenShortcut,
  matchPages,
  moveIndex,
  normalizeQuery,
  projectHref,
  shortcutHint,
  taskHref,
} from "../searchModel";

const key = (k: string, extra: Partial<Parameters<typeof isOpenShortcut>[0]> = {}) => ({
  key: k,
  metaKey: false,
  ctrlKey: false,
  altKey: false,
  shiftKey: false,
  target: null,
  ...extra,
});

describe("FEAT-20 search rules follow the vendored contract", () => {
  it("query length and limit", () => {
    expect(SEARCH_RULES.queryMin).toBe(contract.search.queryMin);
    expect(SEARCH_RULES.queryMax).toBe(contract.search.queryMax);
    expect(SEARCH_RULES.limit).toBeLessThanOrEqual(contract.search.limitMax);
  });

  it("the response schema has exactly the contract's fields", () => {
    expect(Object.keys(SearchResultSchema.shape).sort()).toEqual([...contract.search.fields.result].sort());
    expect(Object.keys(SearchResultSchema.shape.tasks.element.shape).sort()).toEqual([...contract.search.fields.task].sort());
    expect(Object.keys(SearchResultSchema.shape.projects.element.shape).sort()).toEqual(
      [...contract.search.fields.project].sort()
    );
  });
});

describe("normalizeQuery and matchPages", () => {
  it("trims, collapses and caps", () => {
    expect(normalizeQuery("  my   month ")).toBe("my month");
    expect(normalizeQuery("x".repeat(150))).toHaveLength(SEARCH_RULES.queryMax);
  });

  it("matches every word against labels and keywords, from queryMin letters", () => {
    expect(matchPages("s")).toEqual([]);
    expect(matchPages("sett").map((p) => p.label)).toEqual(["Settings"]);
    expect(matchPages("PASSWORD").map((p) => p.label)).toEqual(["Settings"]);
    expect(matchPages("archived boards").map((p) => p.href)).toEqual(["/projects?tab=archived"]);
    expect(matchPages("nothing here")).toEqual([]);
  });
});

describe("links", () => {
  it("a project task opens on its project, a loose one on Today; a series carries its template", () => {
    expect(taskHref({ task_id: "task-1", project_id: "PRJ 1", template_id: null })).toBe("/projects/PRJ%201?task=task-1");
    expect(taskHref({ task_id: "t/2", project_id: null, template_id: "TMP-9" })).toBe("/dashboard?task=t%2F2&series=TMP-9");
    expect(projectHref({ project_id: "PRJ/1" })).toBe("/projects/PRJ%2F1");
  });

  it("findLinkedTask matches the id, else the series", () => {
    const rows = [
      { task_id: "a", repeat: null },
      { task_id: "b", repeat: { template_id: "TMP-1" } },
    ];
    expect(findLinkedTask(rows, "a", null)).toBe(rows[0]);
    expect(findLinkedTask(rows, "other-occurrence", "TMP-1")).toBe(rows[1]);
    expect(findLinkedTask(rows, "zzz", null)).toBeUndefined();
    expect(findLinkedTask(rows, null, "TMP-1")).toBeUndefined();
  });
});

describe("buildItems", () => {
  const result: SearchResult = {
    query: "paint",
    projects: [
      { project_id: "P1", title: "Paint house", color: "#336699", status: "archived", shared: true },
    ],
    tasks: [
      {
        task_id: "T1",
        title: "Buy paint",
        status: "Complete",
        priority: "Low",
        due_date: null,
        project_id: "P1",
        project_title: "Paint house",
        project_color: "#336699",
        template_id: null,
      },
      {
        task_id: "T2",
        title: "Paint daily",
        status: "Pending",
        priority: null,
        due_date: null,
        project_id: null,
        project_title: null,
        project_color: null,
        template_id: "TMP-1",
      },
    ],
  };

  it("pages, then projects, then tasks, with their details and links", () => {
    const items = buildItems("paint", result);
    expect(items.map((i) => [i.group, i.label, i.detail, i.href])).toEqual([
      ["projects", "Paint house", "Shared with you · Archived", "/projects/P1"],
      ["tasks", "Buy paint", "Paint house · Done", "/projects/P1?task=T1"],
      ["tasks", "Paint daily", "Repeats", "/dashboard?task=T2&series=TMP-1"],
    ]);
    expect(items[1].done).toBe(true);
    expect(new Set(items.map((i) => i.key)).size).toBe(items.length);
  });

  it("pages come first and need no answer", () => {
    expect(buildItems("today", undefined).map((i) => i.href)).toEqual(["/dashboard"]);
  });

  it("FEAT-26 finds my tags, with or without #, and opens the tag's page", () => {
    const tags = [{ id: "t1", name: "errand", color: "orange" as const, count: 3 }];
    for (const q of ["erra", "#erra"]) {
      const found = buildItems(q, undefined, tags).filter((i) => i.group === "tags");
      expect(found.map((i) => i.href)).toEqual(["/tags/t1"]);
    }
    expect(buildItems("milk", undefined, tags)).toEqual([]);
  });

  it("every page link is a real signed-in route", () => {
    for (const p of SEARCH_PAGES) expect(p.href.startsWith("/")).toBe(true);
  });
});

describe("keyboard", () => {
  it("moveIndex wraps and starts at an end", () => {
    expect(moveIndex(0, 1, 3)).toBe(1);
    expect(moveIndex(2, 1, 3)).toBe(0);
    expect(moveIndex(0, -1, 3)).toBe(2);
    expect(moveIndex(-1, 1, 3)).toBe(0);
    expect(moveIndex(-1, -1, 3)).toBe(2);
    expect(moveIndex(0, 1, 0)).toBe(-1);
  });

  it("Ctrl/Cmd+K anywhere, / outside fields", () => {
    expect(isOpenShortcut(key("k", { ctrlKey: true }))).toBe(true);
    expect(isOpenShortcut(key("K", { metaKey: true }))).toBe(true);
    expect(isOpenShortcut(key("k", { ctrlKey: true, shiftKey: true }))).toBe(false);
    expect(isOpenShortcut(key("k", { ctrlKey: true, altKey: true }))).toBe(false);
    expect(isOpenShortcut(key("k"))).toBe(false);
    expect(isOpenShortcut(key("/"))).toBe(true);
    expect(isOpenShortcut(key("/", { target: { tagName: "INPUT" } as unknown as EventTarget }))).toBe(false);
    expect(isOpenShortcut(key("/", { target: { tagName: "DIV", isContentEditable: true } as unknown as EventTarget }))).toBe(false);
    expect(isOpenShortcut(key("k", { ctrlKey: true, target: { tagName: "TEXTAREA" } as unknown as EventTarget }))).toBe(true);
  });

  it("the hint follows the platform", () => {
    expect(shortcutHint("MacIntel")).toBe("⌘K");
    expect(shortcutHint("Win32")).toBe("Ctrl K");
  });
});
