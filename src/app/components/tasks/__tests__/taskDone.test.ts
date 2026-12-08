import { describe, expect, it, vi } from "vitest";
import { createToastController } from "@/hooks/toastController";
import { doneCountOf, doneToastText, showDoneToast, undoVarsFor } from "../useTaskDone";

describe("the done moment in task rows (R1 §3)", () => {
  it("R6: reads N from the today query's doneCount (the subtitle's number)", () => {
    const today = { date: "2026-11-29", doneToday: [], doneCount: 4, plannedCount: 6, leftToday: [] };
    expect(doneCountOf(today)).toBe(4);
    expect(doneCountOf(undefined)).toBeNull();
  });

  it("says \"Done. That's N today.\", or just \"Done.\" without a count", () => {
    expect(doneToastText(4)).toBe("Done. That's 4 today.");
    expect(doneToastText(null)).toBe("Done.");
    expect(doneToastText(0)).toBe("Done.");
  });

  it("shows the toast with Undo for 5 s; Undo sets the task back to Pending", () => {
    vi.useFakeTimers();
    const toast = createToastController();
    const setStatus = vi.fn();
    showDoneToast(toast, 4, () => setStatus(undoVarsFor("t1")));
    const shown = toast.getSnapshot().toast;
    expect(shown).toMatchObject({ title: "Done. That's 4 today.", tone: "success", action: { label: "Undo" } });
    toast.act();
    expect(setStatus).toHaveBeenCalledWith({ taskId: "t1", to: "Pending", from: "Complete" });
    showDoneToast(toast, 5, () => {});
    vi.advanceTimersByTime(4_999);
    expect(toast.getSnapshot().exiting).toBe(false);
    vi.advanceTimersByTime(1);
    expect(toast.getSnapshot().exiting).toBe(true);
    vi.useRealTimers();
  });
});
