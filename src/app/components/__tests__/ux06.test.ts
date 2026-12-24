import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { pickedColorName } from "@/app/components/projects/colorTileRules";
import { assigneeFieldMode, autoAssignee, isTeamProject, UNASSIGNED } from "@/app/components/tasks/assignee";
import { RECURRING_DELETE_COPY, recurringConfirmLabel } from "@/app/components/tasks/deleteConfirmState";
import { CANNOT_UNDO, subjectName } from "@/app/components/ui/overlay";

/** UX-06 (Dec 14 feedback batch): colour tiles, due date clear, assignee and status on create, delete UI. */

const src = (rel: string) => readFileSync(join(__dirname, "..", "..", "..", rel), "utf8");
const owner = { user_id: "o", username: "olive", fullname: "Olive" };
const ana = { user_id: "a", username: "ana", fullname: "Ana" };

describe("UX-06 colour tiles", () => {
  it("matches the saved label without case; unknown or empty is none", () => {
    expect(pickedColorName("mint")).toBe("Mint");
    expect(pickedColorName("Baby Blue")).toBe("Baby Blue");
    expect(pickedColorName("")).toBeNull();
    expect(pickedColorName(null)).toBeNull();
    expect(pickedColorName("Teal")).toBeNull();
  });

  it("the project form uses the tiles, not the dropdown, and can clear its due date", () => {
    const modal = src("app/components/modals/projectModal.tsx");
    expect(modal).toContain("<ColorTiles");
    expect(modal).not.toContain("<Select");
    expect(modal).toContain('aria-label="Clear due date"');
    expect(modal).toContain('formik.setFieldValue("due_date", null)');
  });
});

describe("UX-06 assignee on a task", () => {
  const base = { projectId: "p", isRecurring: false, sharingEnabled: true, value: UNASSIGNED };

  it("a team project has someone besides the owner", () => {
    expect(isTeamProject(undefined)).toBe(false);
    expect(isTeamProject({ owner, members: [] })).toBe(false);
    expect(isTeamProject({ owner, members: [owner] })).toBe(false);
    expect(isTeamProject({ owner, members: [ana] })).toBe(true);
  });

  it("the field shows only for a team project; a solo task that still has someone can only be cleared", () => {
    expect(assigneeFieldMode({ ...base, team: true })).toBe("select");
    expect(assigneeFieldMode({ ...base, team: false })).toBe("none");
    expect(assigneeFieldMode({ ...base, team: undefined })).toBe("none");
    expect(assigneeFieldMode({ ...base, team: false, value: "a" })).toBe("clear");
    expect(assigneeFieldMode({ ...base, projectId: undefined, team: true })).toBe("none");
    expect(assigneeFieldMode({ ...base, sharingEnabled: false, team: true })).toBe("none");
    expect(assigneeFieldMode({ ...base, isRecurring: true, team: true })).toBe("hint");
    expect(assigneeFieldMode({ ...base, isRecurring: true, team: false })).toBe("none");
  });

  it("a new task in a team project starts assigned to me, once per project", () => {
    const v = { creating: true, team: true, isRecurring: false, projectId: "p", value: UNASSIGNED, meId: "me", autoAssignedFor: undefined };
    expect(autoAssignee(v)).toBe("me");
    expect(autoAssignee({ ...v, autoAssignedFor: "p" })).toBeNull(); // chose Unassigned afterwards: it sticks
    expect(autoAssignee({ ...v, autoAssignedFor: "q" })).toBe("me"); // another project starts over
    expect(autoAssignee({ ...v, creating: false })).toBeNull();
    expect(autoAssignee({ ...v, team: false })).toBeNull();
    expect(autoAssignee({ ...v, team: undefined })).toBeNull();
    expect(autoAssignee({ ...v, isRecurring: true })).toBeNull();
    expect(autoAssignee({ ...v, value: "a" })).toBeNull();
    expect(autoAssignee({ ...v, meId: undefined })).toBeNull();
  });
});

describe("UX-06 status on create", () => {
  it("a new task is Pending and the create form has no Status field", () => {
    expect(src("app/components/tasks/useTaskEditor.ts")).toContain('export const NEW_TASK_STATUS = "Pending";');
    expect(src("app/components/tasks/useTaskEditor.ts")).toContain("status: NEW_TASK_STATUS,");
    expect(src("app/components/modals/taskModal.tsx")).toMatch(/\{isUpdate \? \(\s*<div data-field="status"/);
  });
});

describe("UX-06 delete", () => {
  it("the task's Delete button always shows on a device without hover", () => {
    const item = src("app/components/taskItem.tsx");
    expect(item).toContain('export const TOUCH_SHOWS = "[@media(hover:none)]:opacity-100";');
    expect(item).toMatch(/opacity-0 focus-visible:opacity-100 \$\{TOUCH_SHOWS\}/);
  });

  it("the subject card cuts long names at 80 characters", () => {
    expect(subjectName("Buy milk")).toBe("Buy milk");
    expect(subjectName("   ")).toBe("Untitled");
    expect(subjectName("x".repeat(90))).toBe(`${"x".repeat(80)}…`);
    expect(CANNOT_UNDO).toBe("You can't undo this.");
  });

  it("the recurring confirm's red button says what it deletes", () => {
    expect(recurringConfirmLabel("one")).toBe("Delete this task");
    expect(recurringConfirmLabel("all")).toBe("Delete all repeats");
    expect(RECURRING_DELETE_COPY.oneLabel).toBe("Only this task");
  });

  it("no delete uses the old generic modal", () => {
    for (const f of [
      "app/components/tasks/TaskDeleteConfirm.tsx",
      "app/components/dashboard/DashboardView.tsx",
      "app/components/chat/ChatPanel.tsx",
    ]) {
      expect(src(f)).not.toContain("ConfirmationModal");
    }
  });
});

describe("UX-06b", () => {
  it("native date inputs shrink to their box", async () => {
    const { inputTypeClasses, NATIVE_DATE_FIX } = await import("@/app/components/ui/field");
    expect(inputTypeClasses("date")).toBe(NATIVE_DATE_FIX);
    expect(NATIVE_DATE_FIX).toContain("min-w-0");
    expect(inputTypeClasses("text")).toBe("");
    expect(inputTypeClasses(undefined)).toBe("");
  });

  it("hides the Project field when there are no projects", async () => {
    const { showProjectField } = await import("@/app/components/tasks/projectFieldRules");
    expect(showProjectField({ optionCount: 0, preselected: false, projectId: "" })).toBe(false);
    expect(showProjectField({ optionCount: 2, preselected: false, projectId: "" })).toBe(true);
    expect(showProjectField({ optionCount: 0, preselected: true })).toBe(true);
    expect(showProjectField({ optionCount: 0, preselected: false, projectId: "p1" })).toBe(true);
  });
});

describe("UX-06c (Qodo review)", () => {
  it("Create waits only while a new non-recurring task's members load", async () => {
    const { assigneeDefaultPending } = await import("@/app/components/tasks/assignee");
    const v = { creating: true, isRecurring: false, eligible: true, membersLoading: true, defaultDue: false };
    expect(assigneeDefaultPending(v)).toBe(true);
    expect(assigneeDefaultPending({ ...v, membersLoading: false })).toBe(false);
    expect(assigneeDefaultPending({ ...v, membersLoading: false, defaultDue: true })).toBe(true);
    expect(assigneeDefaultPending({ ...v, eligible: false })).toBe(false);
    expect(assigneeDefaultPending({ ...v, isRecurring: true })).toBe(false);
    expect(assigneeDefaultPending({ ...v, creating: false })).toBe(false);
  });

  it("auto-assign counts a project as decided only once my id is known", () => {
    const s = src("app/components/tasks/AssigneeSelect.tsx");
    expect(s).toContain("if (!isRecurring && me) autoAssignedFor.current = projectId;");
    expect(s).toContain("members.refetch()");
    expect(s).toContain("<LoadError");
    expect(s).toContain("eligible && !isRecurring && members.isError");
  });

  it("the recurring confirm keeps its choice only while open", () => {
    const s = src("app/components/tasks/RecurringDeleteConfirm.tsx");
    const guard = s.indexOf("if (!flow.confirmation.open) return null;");
    const state = s.indexOf('useState<RecurringScope>("one")');
    expect(guard).toBeGreaterThan(-1);
    expect(state).toBeGreaterThan(s.indexOf("function OpenRecurringDeleteConfirm"));
  });

  it("confirms sit above panels, scroll on short screens and announce the item", () => {
    const s = src("app/components/ui/overlay.tsx");
    expect(s).toContain("const CONFIRM_LAYER = LAYER.confirm;");
    expect(s).toContain("max-h-[calc(100dvh-2rem)] overflow-y-auto");
    expect(s).toContain("[@media(max-height:480px)]:overflow-visible");
    expect(s).toContain("<div className={SCROLL_BODY}>");
    expect(s).toMatch(/sr-only"> \{`\$\{subject\.kind\}: \$\{subjectFullName\(subject\.name\)\}`\}/);
    expect(src("app/components/chat/ChatPanel.tsx")).toContain("${LAYER.panel}");
  });
});

describe("UX-06c round 2 (Qodo review)", () => {
  it("a screen reader hears the whole name; the card cuts it", async () => {
    const { subjectFullName, subjectName } = await import("@/app/components/ui/overlay");
    const long = `${"a".repeat(85)} end`;
    expect(subjectFullName(long)).toBe(long);
    expect(subjectName(long).endsWith("…")).toBe(true);
    expect(subjectFullName("  ")).toBe("Untitled");
  });

  it("the Move to board list has no scroll of its own", () => {
    expect(src("app/components/boards/BoardsView.tsx")).not.toContain("max-h-[50vh]");
  });
});
