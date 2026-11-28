import { describe, expect, it, vi } from "vitest";
import { createToastController } from "@/hooks/toastController";
import { doneToastText, doneTodayFrom, localDateKey, showDoneToast, undoVarsFor } from "../useTaskDone";

describe("the done moment in task rows (R1 §3)", () => {
  const points = [
    { date: "2026-11-28", day: "Sat", completed: 2 },
    { date: "2026-11-29", day: "Sun", completed: 4 },
  ];

  it("reads today's count from the trend, else the latest day", () => {
    expect(doneTodayFrom(points, new Date(2026, 10, 29, 10))).toBe(4);
    expect(doneTodayFrom(points, new Date(2026, 10, 30, 1))).toBe(4); // server day not rolled yet
    expect(doneTodayFrom([], new Date())).toBeNull();
    expect(localDateKey(new Date(2026, 0, 5))).toBe("2026-01-05");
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
