import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { SUBTASK_MESSAGES } from "@/app/schemas/createSubTaskSchema";
import { SUBTASK_COPY, renameToSend, subtaskProgress, subtaskTitleError } from "../subtaskModel";

const src = (f: string) => readFileSync(join(__dirname, "..", "..", "..", "..", f), "utf8");

describe("SUB-01 subtask progress", () => {
  it("is null with no subtasks", () => {
    expect(subtaskProgress([])).toBeNull();
    expect(subtaskProgress(null)).toBeNull();
  });
  it("counts done over total, with words for screen readers", () => {
    const p = subtaskProgress([{ status: "Complete" }, { status: "Pending" }, { status: "Complete" }]);
    expect(p).toEqual({ done: 2, total: 3, text: "2/3", words: "2 of 3 subtasks done", allDone: false });
    expect(subtaskProgress([{ status: "Complete" }])?.allDone).toBe(true);
  });
});

describe("SUB-01 titles", () => {
  it("follows the BE rules (trimmed, 2 to 100)", () => {
    expect(subtaskTitleError("   ")).toBe(SUBTASK_MESSAGES.titleRequired);
    expect(subtaskTitleError(" a ")).toBe(SUBTASK_MESSAGES.titleMin);
    expect(subtaskTitleError("x".repeat(101))).toBe(SUBTASK_COPY.titleMax);
    expect(subtaskTitleError("  Buy milk ")).toBeNull();
  });
  it("sends a rename only when the trimmed title changed and is valid", () => {
    expect(renameToSend("Buy milk", " Buy milk ")).toBeNull();
    expect(renameToSend("Buy milk", "x")).toBeNull();
    expect(renameToSend("Buy milk", "  Buy oat milk ")).toBe("Buy oat milk");
  });
});

describe("SUB-01 Today row", () => {
  const item = src("app/components/taskItem.tsx");
  const list = src("app/components/subtasks/SubtaskList.tsx");
  it("shows the count as the toggle, and + Subtask when there are none", () => {
    expect(item).toContain("aria-expanded={showSubtasks}");
    expect(item).toContain("{progress.text}");
    expect(item).toContain("aria-label={`Add a subtask to ${task.title}`}");
  });
  it("uses the shared list, with no success toasts", () => {
    expect(item).toContain("<SubtaskList");
    expect(item).not.toMatch(/Subtask added successfully|SubTask deleted successfully|completed successfully/);
    expect(list).not.toMatch(/'success'|"success"/);
  });
  it("keeps the add field open after Enter, and Esc closes it", () => {
    expect(list).toMatch(/setDraft\(""\);[\s\S]*addRef\.current\?\.focus\(\);/);
    expect(list).toMatch(/e\.key === "Escape"[\s\S]*closeAdd\(\)/);
  });
  it("renames inline and every row's Delete is named", () => {
    expect(list).toContain("aria-label={`Rename subtask ${title}`}");
    expect(list).toContain("aria-label={`Delete subtask ${title}`}");
    expect(list).toContain("[@media(hover:none)]:opacity-100");
  });
});
