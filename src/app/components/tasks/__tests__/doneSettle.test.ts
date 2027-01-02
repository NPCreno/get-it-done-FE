import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { DONE_TIMING } from "@/app/components/ui/doneMoment";
import { DONE_SETTLE_MS, splitOpenDone } from "../doneSettle";

const src = (p: string) => readFileSync(join(process.cwd(), "src", p), "utf8");

describe("UX-09 Today keeps a just-ticked row while the ripple plays", () => {
  const tasks = [
    { task_id: "a", status: "Pending" },
    { task_id: "b", status: "Complete" },
    { task_id: "c", status: "Complete" },
  ];
  it("a held Complete task stays open; the rest split by status, order kept", () => {
    expect(splitOpenDone(tasks, new Set(["b"]))).toEqual({
      open: [tasks[0], tasks[1]],
      done: [tasks[2]],
    });
    expect(splitOpenDone(tasks).open.map((t) => t.task_id)).toEqual(["a"]);
  });
  it("the hold outlasts the ripple plus the strike", () => {
    expect(DONE_SETTLE_MS).toBeGreaterThanOrEqual(DONE_TIMING.checkMs + DONE_TIMING.strikeMs);
  });
  it("Today's rows hold on tick and keep their key when the status flips (no remount mid-animation)", () => {
    const board = src("app/components/dashboard/TaskBoard.tsx");
    expect(board).toContain("onTicked={hold}");
    expect(board).toContain("splitOpenDone<ITask>(tasks, settling)");
    expect(board).not.toMatch(/key=\{`\$\{prefix\}-\$\{task\.task_id\}-\$\{task\.status\}`\}/);
    expect(src("app/components/taskItem.tsx")).toMatch(/taskDone\.toggle\(\(\) => \{[^}]*onTicked\?\.\(task\.task_id\);/);
  });
});
