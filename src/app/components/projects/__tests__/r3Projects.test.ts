import { describe, expect, it } from "vitest";
import type { ProjectOverviewRow } from "@/app/contracts/responses";
import { selectableProjects } from "@/app/components/tasks/assignee";
import {
  EMPTY_COPY,
  focusText,
  layoutFromParam,
  numberWord,
  percentDone,
  projectsHref,
  projectsSubtitle,
  rowMeta,
  rowsForTab,
  tabFromParam,
  tabLabels,
  tasksDoneRest,
} from "../projectCopy";
import {
  DONE_PREVIEW,
  doneView,
  membersPreview,
  quickAddDraft,
  sessionsText,
  sortOpen,
  splitTasks,
  statusActions,
  statusToast,
} from "../projectPage";

/** R3 boards 08 and 09: the copy and the pure rules (plan 55-R3b §6). */

describe("board 08 subtitle and week line", () => {
  it("one to ten as words with a capital, then digits", () => {
    expect(numberWord(6, true)).toBe("Six");
    expect(numberWord(10)).toBe("ten");
    expect(numberWord(11, true)).toBe("11");
    expect(numberWord(0)).toBe("zero");
  });

  it("the board's sentence; the second part goes at 0; nothing active", () => {
    expect(projectsSubtitle({ active: 6, finishedThisMonth: 2 })).toBe("Six on the go. Two finished this month.");
    expect(projectsSubtitle({ active: 1, finishedThisMonth: 0 })).toBe("One on the go.");
    expect(projectsSubtitle({ active: 12, finishedThisMonth: 11 })).toBe("12 on the go. 11 finished this month.");
    expect(projectsSubtitle({ active: 0, finishedThisMonth: 1 })).toBe("Nothing on the go right now. One finished this month.");
    expect(projectsSubtitle({ active: 0, finishedThisMonth: 0 })).toBe("Nothing on the go right now.");
  });

  it("focus: 45 min, 1 h, 9 h 10 min, 0 min", () => {
    expect(focusText(45)).toBe("45 min");
    expect(focusText(60)).toBe("1 h");
    expect(focusText(550)).toBe("9 h 10 min");
    expect(focusText(0)).toBe("0 min");
  });

  it("tasks done: singular and plural", () => {
    expect(tasksDoneRest(1)).toBe("task done this week");
    expect(tasksDoneRest(27)).toBe("tasks done this week");
    expect(tasksDoneRest(0)).toBe("tasks done this week");
  });
});

describe("tabs", () => {
  it("the tab comes from ?tab=, Active by default", () => {
    expect(tabFromParam(null)).toBe("active");
    expect(tabFromParam("finished")).toBe("finished");
    expect(tabFromParam("archived")).toBe("archived");
    expect(tabFromParam("ARCHIVED")).toBe("active");
    expect(tabFromParam("whatever")).toBe("active");
    expect(projectsHref("active")).toBe("/projects");
    expect(projectsHref("finished")).toBe("/projects?tab=finished");
  });

  it("FEAT-15b: ?view=boards picks the Boards layout and the href keeps both", () => {
    expect(layoutFromParam("boards")).toBe("boards");
    expect(layoutFromParam(null)).toBe("list");
    expect(layoutFromParam("grid")).toBe("list");
    expect(projectsHref("active", "boards")).toBe("/projects?view=boards");
    expect(projectsHref("archived", "boards")).toBe("/projects?tab=archived&view=boards");
    expect(projectsHref("finished", "list")).toBe("/projects?tab=finished");
  });

  it("labels as drawn: counts on Active and Finished only", () => {
    expect(tabLabels({ active: 6, finished: 2 })).toEqual({ active: "Active · 6", finished: "Finished · 2", archived: "Archived" });
  });

  it("board 02's empty-state copy", () => {
    expect(EMPTY_COPY.title).toBe("No projects yet");
    expect(EMPTY_COPY.body).toBe("A project is a name and a short list. Start with something you're already in the middle of, like a move or a course.");
  });
});

const NOW = new Date("2026-11-30T09:00:00Z");
const row = (over: Partial<ProjectOverviewRow> = {}): ProjectOverviewRow => ({
  project_id: "p1",
  title: "Website refresh",
  description: "",
  color: "",
  colorLabel: "",
  due_date: null,
  createdAt: "2026-10-19T09:00:00Z",
  status: "active",
  finishedAt: null,
  total: 12,
  done: 7,
  nextTask: { task_id: "t1", title: "Write the About page draft", due_date: "2026-11-30T12:00:00Z" },
  focusMinutes: 200,
  ...over,
});

describe("rows", () => {
  it("pct rounds, and an empty project is 0", () => {
    expect(percentDone(7, 12)).toBe(58);
    expect(percentDone(9, 16)).toBe(56);
    expect(percentDone(10, 12)).toBe(83);
    expect(percentDone(14, 30)).toBe(47);
    expect(percentDone(3, 8)).toBe(38);
    expect(percentDone(2, 5)).toBe(40);
    expect(percentDone(0, 0)).toBe(0);
  });

  it("meta: Next + when; All tasks done; No tasks yet; shared prefix", () => {
    expect(rowMeta(row(), NOW, "UTC")).toEqual({ lead: "Next: Write the About page draft", when: { text: "Today", late: false }, pct: 58 });
    expect(rowMeta(row({ nextTask: null, done: 12 }), NOW, "UTC")).toEqual({ lead: "All tasks done", when: null, pct: 100 });
    expect(rowMeta(row({ nextTask: null, total: 0, done: 0 }), NOW, "UTC").lead).toBe("No tasks yet");
    expect(rowMeta(row({ owner_username: "jo" }), NOW, "UTC").lead).toBe("Shared by @jo · Next: Write the About page draft");
  });

  it("Finished rows: 'Finished {date}', a full bar, no Next; Archived rows keep their progress", () => {
    const f = rowMeta(row({ status: "finished", finishedAt: "2026-11-26T12:00:00Z" }), NOW, "UTC");
    expect(f).toEqual({ lead: "Finished Thu", when: null, pct: 100 });
    expect(rowMeta(row({ status: "archived" }), NOW, "UTC")).toEqual({ lead: "Archived", when: null, pct: 58 });
  });

  it("each tab lists its own status", () => {
    const rows = [row({ project_id: "a" }), row({ project_id: "f", status: "finished" }), row({ project_id: "x", status: "archived" })];
    expect(rowsForTab(rows, "active").map((r) => r.project_id)).toEqual(["a"]);
    expect(rowsForTab(rows, "finished").map((r) => r.project_id)).toEqual(["f"]);
    expect(rowsForTab(rows, "archived").map((r) => r.project_id)).toEqual(["x"]);
  });
});

const task = (id: string, over: Record<string, unknown> = {}) => ({
  task_id: id,
  status: "Pending" as "Pending" | "Complete" | "Overdue",
  due_date: null as string | null,
  createdAt: "2026-11-01T00:00:00Z",
  updatedAt: "2026-11-01T00:00:00Z",
  completedAt: null as string | null,
  ...over,
});

describe("board 09 lists", () => {
  it("Up next: due ascending (overdue first), no date last, then oldest first", () => {
    const list = sortOpen([
      task("nodate-new", { createdAt: "2026-11-20T00:00:00Z" }),
      task("tomorrow", { due_date: "2026-12-01T09:00:00Z" }),
      task("overdue", { due_date: "2026-11-27T09:00:00Z" }),
      task("nodate-old", { createdAt: "2026-11-02T00:00:00Z" }),
      task("today", { due_date: "2026-11-30T09:00:00Z" }),
    ]);
    expect(list.map((t) => t.task_id)).toEqual(["overdue", "today", "tomorrow", "nodate-old", "nodate-new"]);
  });

  it("Done: newest completion first; a just-ticked task stays in Up next while it settles", () => {
    const tasks = [
      task("a", { status: "Complete", completedAt: "2026-11-25T00:00:00Z" }),
      task("b", { status: "Complete", completedAt: "2026-11-28T00:00:00Z" }),
      task("c", { createdAt: "2026-10-01T00:00:00Z" }),
    ];
    expect(splitTasks(tasks).done.map((t) => t.task_id)).toEqual(["b", "a"]);
    const held = splitTasks(tasks, new Set(["b"]));
    expect(held.open.map((t) => t.task_id)).toEqual(["c", "b"]);
    expect(held.done.map((t) => t.task_id)).toEqual(["a"]);
  });

  it("Show {n} more, then Show fewer; three or fewer has no toggle", () => {
    const seven = ["1", "2", "3", "4", "5", "6", "7"];
    expect(DONE_PREVIEW).toBe(3);
    expect(doneView(seven, false)).toEqual({ shown: ["1", "2", "3"], toggle: "Show 4 more" });
    expect(doneView(seven, true)).toEqual({ shown: seven, toggle: "Show fewer" });
    expect(doneView(["1", "2", "3"], false)).toEqual({ shown: ["1", "2", "3"], toggle: null });
  });

  it("the add form: an empty title does nothing; a title is Medium, Pending, not recurring, in the project", () => {
    expect(quickAddDraft("p1", "")).toBeNull();
    expect(quickAddDraft("p1", "   ")).toBeNull();
    expect(quickAddDraft("p1", "  Pick three photos ")).toEqual({
      project_id: "p1",
      title: "Pick three photos",
      priority: "Medium",
      status: "Pending",
      isRecurring: false,
    });
  });

  it("sessions: the count only (no estimate)", () => {
    expect(sessionsText(1)).toBe("1 session");
    expect(sessionsText(2)).toBe("2 sessions");
  });

  it("status menu and toasts", () => {
    expect(statusActions("active").map((a) => a.label)).toEqual(["Mark as finished", "Archive"]);
    expect(statusActions("finished").map((a) => a.label)).toEqual(["Mark as active", "Archive"]);
    expect(statusActions("archived").map((a) => a.label)).toEqual(["Unarchive"]);
    expect(statusToast("finished")).toEqual({ title: "Marked as finished.", undo: true });
    expect(statusToast("archived")).toEqual({ title: "Archived.", undo: true });
    expect(statusToast("active")).toEqual({ title: "Back to active.", undo: false });
  });

  it("members: five avatars, then +n", () => {
    expect(membersPreview([1, 2, 3, 4, 5, 6, 7])).toEqual({ shown: [1, 2, 3, 4, 5], more: 2 });
    expect(membersPreview([1, 2])).toEqual({ shown: [1, 2], more: 0 });
  });
});

describe("task creator: archived projects", () => {
  it("are not offered for a new task; an edited task keeps its own", () => {
    const projects = [{ project_id: "a" }, { project_id: "x" }];
    const archived = new Set(["x"]);
    expect(selectableProjects(projects, archived).map((p) => p.project_id)).toEqual(["a"]);
    expect(selectableProjects(projects, archived, "x").map((p) => p.project_id)).toEqual(["a", "x"]);
    expect(selectableProjects(projects, new Set()).map((p) => p.project_id)).toEqual(["a", "x"]);
  });
});
