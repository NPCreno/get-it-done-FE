import { describe, expect, it } from "vitest";
import {
  addedText,
  applyProject,
  buildLine,
  dueIso,
  duePreview,
  isQuickAddKey,
  matchProjects,
  newProjectName,
  parseQuickAdd,
  partWords,
  placeOf,
  previewSpoken,
  projectQueryAt,
  quickDraft,
  shiftSpans,
  tagQueryAt,
  tagsSpoken,
  type ParseOptions,
} from "@/lib/quickAdd";

// Thursday 31 December 2026, 10:00 local: the day the design is drawn on.
const NOW = new Date(2026, 11, 31, 10, 0);
const P = [
  { project_id: "p1", title: "Launch" },
  { project_id: "p2", title: "Launch party" },
  { project_id: "p3", title: "health" },
  { project_id: "p4", title: "home" },
];
const parse = (t: string, o: Partial<ParseOptions> = {}) => parseQuickAdd(t, { now: NOW, projects: P, ...o });
/** "title | date | priority | project" */
const read = (t: string, o: Partial<ParseOptions> = {}) => {
  const p = parse(t, o);
  return [p.title, p.due ? duePreview(p.due, o.now ?? NOW) : "-", p.priority ?? "-", p.project?.title ?? "-"].join(" | ");
};

describe("FEAT-24 what quick add understands", () => {
  it.each([
    ["pay bill tomorrow 5pm !high", "pay bill | Fri, Jan 1 · 5:00 PM | High | -"],
    ["pay bill today", "pay bill | Thu, Dec 31 | - | -"],
    ["call mom tonight", "call mom | Thu, Dec 31 · 8:00 PM | - | -"],
    ["call mom tonight at 9", "call mom | Thu, Dec 31 · 9:00 PM | - | -"],
    ["gym tmrw", "gym | Fri, Jan 1 | - | -"],
    ["fix header fri", "fix header | Fri, Jan 1 | - | -"],
    ["gym mon", "gym | Mon, Jan 4 | - | -"],
    ["report thursday", "report | Thu, Dec 31 | - | -"],
    ["report thursday 5pm", "report | Thu, Dec 31 · 5:00 PM | - | -"],
    ["report thursday 9am", "report | Thu, Jan 7 · 9:00 AM | - | -"],
    ["plan next monday", "plan | Mon, Jan 4 | - | -"],
    ["plan next fri", "plan | Fri, Jan 8 | - | -"],
    ["tax jan 15", "tax | Fri, Jan 15 | - | -"],
    ["tax 15 jan", "tax | Fri, Jan 15 | - | -"],
    ["tax January 15th, 2028", "tax | Sat, Jan 15, 2028 | - | -"],
    ["tax 1/15", "tax | Fri, Jan 15 | - | -"],
    ["tax 12/30", "tax | Thu, Dec 30, 2027 | - | -"],
    ["trip in 3 days", "trip | Sun, Jan 3 | - | -"],
    ["trip in 2 weeks", "trip | Thu, Jan 14 | - | -"],
    ["trip in a month", "trip | Sun, Jan 31 | - | -"],
    ["call vet 5:30pm", "call vet | Today · 5:30 PM | - | -"],
    ["call vet 17:00", "call vet | Today · 5:00 PM | - | -"],
    ["call vet at 5", "call vet | Today · 5:00 PM | - | -"],
    ["call vet at 11", "call vet | Today · 11:00 AM | - | -"],
    ["call vet 09:00", "call vet | Tomorrow · 9:00 AM | - | -"],
    ["lunch at noon", "lunch | Today · 12:00 PM | - | -"],
    ["a !h", "a | - | High | -"],
    ["a !med", "a | - | Medium | -"],
    ["a !l", "a | - | Low | -"],
    ["post #launch", "post | - | - | Launch"],
    ["post #launch party fri", "post | Fri, Jan 1 | - | Launch party"],
    ["pay bill tomorrow, 5pm", "pay bill | Fri, Jan 1 · 5:00 PM | - | -"],
    ["Pay bill on Friday by 5pm.", "Pay bill | Fri, Jan 1 · 5:00 PM | - | -"],
  ])("%s", (typed, expected) => expect(read(typed)).toBe(expected));

  it.each([
    "call mom",
    'Read "Friday Night Lights"',
    "Read “Friday Night Lights”",
    "Friday's notes",
    "mon-fri rota",
    "maybe wash the car",
    "buy 5 apples",
    "room 25:00 feb 30 13/40",
    "wow! high five",
    "fix bug #12",
    "C#launch notes",
  ])("leaves %s alone", (t) => expect(read(t)).toBe(`${t} | - | - | -`));

  it("the last of two dates counts; the other stays in the title", () => {
    expect(read("talk about friday on monday")).toBe("talk about friday | Mon, Jan 4 | - | -");
  });

  it("a time alone that has passed is tomorrow, and says so", () => {
    const p = parse("call vet 5pm", { now: new Date(2026, 11, 31, 20, 0) });
    expect(p.note).toBe("5 PM already passed today, so it’s tomorrow.");
    expect(duePreview(p.due!, NOW)).toBe("Tomorrow · 5:00 PM");
    expect(parse("call vet 5pm").note).toBeNull();
  });

  it("tonight after 8 PM has no time", () => expect(read("x tonight", { now: new Date(2026, 11, 31, 21, 0) })).toBe("x | Thu, Dec 31 | - | -"));

  it("from Today, no date means today", () => {
    expect(read("call mom", { defaultToday: true })).toBe("call mom | Today | - | -");
    expect(read("call mom fri", { defaultToday: true })).toBe("call mom | Fri, Jan 1 | - | -");
  });

  it("# means nothing without projects (a board column)", () => expect(read("a #launch", { projects: undefined })).toBe("a #launch | - | - | -"));

  it("a picked project wins over one with the same title", () => {
    const twins = [{ project_id: "a", title: "Work" }, { project_id: "b", title: "Work" }];
    expect(parse("x #work", { projects: twins, pickedProjectId: "b" }).project?.project_id).toBe("b");
  });
});

describe("FEAT-24 undoing a guess", () => {
  const text = "Read Friday Night Lights";
  it("kept words are not read again, also while typing goes on", () => {
    const p = parse(text);
    expect(p.title).toBe("Read Night Lights");
    expect(partWords(text, p.parts, "date")).toBe("Friday");
    const more = `${text} fri`;
    const kept = shiftSpans(text, more, p.parts);
    expect(read(more, { kept })).toBe("Read Friday Night Lights | Fri, Jan 1 | - | -");
    const front = `Now ${more}`;
    expect(read(front, { kept: shiftSpans(more, front, kept) })).toBe("Now Read Friday Night Lights | Fri, Jan 1 | - | -");
  });
  it("a kept word that is edited is read again", () => {
    expect(shiftSpans("a friday b", "a frida b", [{ start: 2, end: 8 }])).toEqual([]);
  });
  it("date and time go back together", () => {
    const t = "tomorrow call the vet 5pm";
    expect(partWords(t, parse(t).parts, "date")).toBe("tomorrow 5pm");
  });
});

describe("FEAT-24 # suggestions", () => {
  it("reads the word at the caret", () => {
    expect(projectQueryAt("gym mon #he", 11, P)).toEqual({ start: 8, end: 11, query: "he" });
    expect(projectQueryAt("gym #launch p", 13, P)?.query).toBe("launch p");
    expect(projectQueryAt("fix #12 now", 11, P)).toBeNull();
    expect(projectQueryAt("#he", 3, P, [{ start: 0, end: 3 }])).toBeNull();
    expect(projectQueryAt("a#he", 4, P)).toBeNull();
  });
  it("starts-with first, and offers Create only for a new name", () => {
    expect(matchProjects("h", P).map((p) => p.title)).toEqual(["health", "home", "Launch", "Launch party"]);
    expect(matchProjects("par", P).map((p) => p.title)).toEqual(["Launch party"]);
    expect(newProjectName("he", P)).toBe("he");
    expect(newProjectName("HOME", P)).toBeNull();
    expect(newProjectName("x", P)).toBeNull();
  });
  it("picking replaces the word and moves the caret after it", () => {
    expect(applyProject("gym #he !high", { start: 4, end: 7 }, "health")).toEqual({ text: "gym #health !high", caret: 12 });
  });
});

describe("FEAT-24 what is sent and said", () => {
  it("sends the values, never the line; a day alone ends at 23:59", () => {
    const p = parse("pay bill tomorrow !high #launch");
    expect(quickDraft(p, { projectId: p.project!.project_id })).toEqual({
      project_id: "p1",
      title: "pay bill",
      priority: "High",
      status: "Pending",
      isRecurring: false,
      due_date: new Date(2027, 0, 1, 23, 59).toISOString(),
    });
    expect(quickDraft(parse("Pick three photos"), { projectId: "p1" })).toEqual({
      project_id: "p1",
      title: "Pick three photos",
      priority: "Medium",
      status: "Pending",
      isRecurring: false,
    });
    expect(quickDraft(parse("tomorrow 5pm"))).toBeNull();
    expect(quickDraft(parse("x".repeat(101)))).toBeNull();
  });
  it("speaks the preview and names the toast", () => {
    const p = parse("pay bill tomorrow 5pm !high");
    expect(previewSpoken(p, null, NOW)).toBe("Title pay bill. Due Friday, January 1, 2027, 5 PM. Priority high.");
    expect(addedText(p.title, p.due, NOW)).toBe("Added “pay bill” · Fri 5 PM");
  });
  it("a rebuilt line reads back to the same task, whatever the title says", () => {
    const due = new Date(2027, 0, 1, 17, 30).toISOString();
    const { text, kept } = buildLine({ title: "Read Friday notes", due_date: due, priority: "High", projectTitle: "Launch party" });
    const p = parse(text, { kept });
    expect([p.title, dueIso(p.due), p.priority, p.project?.title]).toEqual(["Read Friday notes", due, "High", "Launch party"]);
    const day = new Date(2027, 0, 1, 23, 59).toISOString();
    const b = buildLine({ title: "a b", due_date: day, priority: "", projectTitle: null });
    expect(b.text).toBe("a b jan 1 2027");
    expect(dueIso(parse(b.text, { kept: b.kept }).due)).toBe(day);
  });
  it("knows where it was opened", () => {
    expect(placeOf("/dashboard")).toEqual({ kind: "today" });
    expect(placeOf("/projects/abc")).toEqual({ kind: "project", projectId: "abc" });
    expect(placeOf("/projects")).toEqual({ kind: "other" });
  });
  it("N opens it only outside a field and on its own", () => {
    const e = { key: "n", metaKey: false, ctrlKey: false, altKey: false, repeat: false, defaultPrevented: false, target: null };
    expect(isQuickAddKey(e)).toBe(true);
    expect(isQuickAddKey({ ...e, ctrlKey: true })).toBe(false);
    expect(isQuickAddKey({ ...e, target: { tagName: "INPUT" } as unknown as EventTarget })).toBe(false);
  });
});

describe("FEAT-26 tags with +", () => {
  const TAGS = [
    { name: "errand", isNew: false },
    { name: "Deep work", isNew: false },
  ] as never;
  const tags = (t: string, o: Partial<ParseOptions> = {}) => parse(t, { tags: TAGS, ...o });
  const names = (t: string, o: Partial<ParseOptions> = {}) => tags(t, o).tags.map((x) => (x.isNew ? `${x.name}*` : x.name));

  it("knows my tags whatever the case, with a space too, and makes new ones", () => {
    expect(names("buy milk +errand")).toEqual(["errand"]);
    expect(tags("buy milk +ERRAND tomorrow").title).toBe("buy milk");
    expect(names("write plan +deep work +groceries")).toEqual(["Deep work", "groceries*"]);
    expect(names("a +errand b +Errand")).toEqual(["errand"]);
  });

  it("a plus that isn't a tag stays in the title", () => {
    for (const t of ["buy milk +1", "call at +5pm", "2+2", "a + b", "c++", "me+errand"]) expect(names(t), t).toEqual([]);
    expect(tags("bring +1").title).toBe("bring +1");
    const off = parse("buy milk +errand");
    expect([off.title, off.tags]).toEqual(["buy milk +errand", []]);
  });

  it("ten tags at most; the next stays as text", () => {
    const p = tags("x " + "abcdefghijk".split("").map((c) => `+t${c}`).join(" "));
    expect(p.tags).toHaveLength(10);
    expect(p.title).toBe("x +tk");
  });

  it("an undone tag is only words", () => {
    const text = "buy milk +errand";
    const p = tags(text);
    const kept = p.parts.filter((x) => x.kind === "tag");
    expect(kept).toHaveLength(1);
    expect(tags(text, { kept }).title).toBe(text);
  });

  it("suggests while one is typed, and over a space only while a tag fits", () => {
    const at = (t: string) => tagQueryAt(t, t.length, TAGS)?.query ?? null;
    expect([at("milk +"), at("milk +er"), at("milk +deep w"), at("milk +errand x"), at("2+2")]).toEqual(["", "er", "deep w", null, null]);
  });

  it("is read out, sent and written back", () => {
    const p = tags("buy milk +errand +groceries");
    expect(tagsSpoken(p.tags)).toBe("Tags errand, and new tag groceries.");
    expect(quickDraft(p)?.tags).toEqual(["errand", "groceries"]);
    expect(quickDraft(tags("buy milk"))).not.toHaveProperty("tags");
    const line = buildLine({ title: "Buy milk", due_date: null, priority: "", projectTitle: null, tags: ["Deep work", "home"] });
    expect(line.text).toBe("Buy milk +Deep work +home");
    expect(names(line.text, { kept: line.kept })).toEqual(["Deep work", "home*"]);
  });
});
