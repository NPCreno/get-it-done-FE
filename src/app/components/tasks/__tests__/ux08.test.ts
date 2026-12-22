import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { toCreateTaskRequest } from "@/app/contracts/mappers";
import { REPEAT_COPY, repeatCounts, showRepeatingSection } from "@/lib/repeating";
import { projectFieldValue } from "../projectFieldRules";
import { todayStartIso } from "../taskDefaults";

const OPTIONS = [
  { name: "Home", project_id: "PRJ-1", color: "blue" },
  { name: "Work (@sam)", project_id: "PRJ-2", color: "green", group: "Shared with me" },
];

describe("UX-08 the Project field shows the task's project", () => {
  it("finds the option by id when the form holds only the id (opened from a project, or editing)", () => {
    expect(projectFieldValue(OPTIONS, { project_id: "PRJ-2", project_title: "", project_color: "" })).toEqual({
      name: "Work (@sam)",
      color: "green",
      project_id: "PRJ-2",
    });
  });
  it("keeps a picked project's own title and colour", () => {
    expect(projectFieldValue(OPTIONS, { project_id: "PRJ-1", project_title: "Home", project_color: "blue" }).name).toBe("Home");
  });
  it("a preselected project wins", () => {
    expect(projectFieldValue(OPTIONS, { project_id: "" }, { title: "Pre", color: null, project_id: "PRJ-9" })).toEqual({
      name: "Pre",
      color: "",
      project_id: "PRJ-9",
    });
  });
  it("empty when nothing is chosen, and an unknown id shows no name", () => {
    expect(projectFieldValue(OPTIONS, { project_id: "" }).name).toBe("");
    expect(projectFieldValue(OPTIONS, { project_id: "PRJ-x" })).toEqual({ name: "", color: "", project_id: "PRJ-x" });
  });
  it("a task created from a project page is sent with that project", () => {
    const draft = toCreateTaskRequest({
      title: "Water plants",
      description: "",
      due_date: null,
      project_id: "PRJ-1",
      project_title: "",
      project_color: "",
      priority: "Low",
      status: "Pending",
      isRecurring: false,
      repeat_every: "",
      repeat_days: [],
      start_date: todayStartIso(),
      end_date: null,
      project: "",
      assignee_id: "",
    });
    expect(draft.project_id).toBe("PRJ-1");
    expect(draft.start_date).toBeUndefined(); // only a repeating task sends a start date
  });
});

describe("UX-08 Start date defaults to today", () => {
  it("is local midnight of the given day", () => {
    const now = new Date(2026, 11, 22, 21, 45, 10);
    const d = new Date(todayStartIso(now));
    expect([d.getFullYear(), d.getMonth(), d.getDate(), d.getHours(), d.getMinutes()]).toEqual([2026, 11, 22, 0, 0]);
  });
});

describe("UX-08 a first repeating task can be added", () => {
  it("the section shows with none on an active or finished project, not on an archived one", () => {
    expect(showRepeatingSection(0, "active")).toBe(true);
    expect(showRepeatingSection(0, "finished")).toBe(true);
    expect(showRepeatingSection(0, "archived")).toBe(false);
    expect(showRepeatingSection(2, "archived")).toBe(true);
  });
  it("its count line reads None yet", () => {
    expect(repeatCounts([])).toBe(REPEAT_COPY.none);
  });
});

describe("UX-08 row hover has room around the check", () => {
  it("Calm and Field rows have 12px side padding (was 2px)", () => {
    const css = readFileSync(join(process.cwd(), "src/styles/theme-tokens.css"), "utf8");
    for (const theme of ["calm", "field"]) {
      const block = css.split(`[data-theme="${theme}"] {`)[1].split("}")[0];
      expect(block).toMatch(/--dash-row-pl: 12px;/);
      expect(block).toMatch(/--dash-row-pr: 12px;/);
    }
  });
});
