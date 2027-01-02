vi.mock("@/app/api/userRequests", () => ({
  updatePreferences: vi.fn(),
  getPreferences: vi.fn(),
  changePassword: vi.fn(),
  deleteAccount: vi.fn(),
}));

import { MutationObserver } from "@tanstack/react-query";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { updatePreferences } from "@/app/api/userRequests";
import type { NotificationPreferences } from "@/app/contracts/responses";
import { qk } from "../keys";
import { setMonthReviewSeenOptions, writeMonthReviewSeen } from "../preferences";
import { browserTimeZone } from "@/lib/whenLabel";
import { deferred, failResult, flush, okResult, testClient } from "./helpers";

/** RD-5 (plan 57b §4): the month card's "See it" and Dismiss save `monthReviewSeen`, optimistic with roll-back. */
describe("monthReviewSeen save", () => {
  const U = "u1";
  const prefs: NotificationPreferences = {
    notifyTaskReminders: true,
    notifyFocusFinished: true,
    notifyDailySummary: true,
    notifyWeeklyRecap: false,
    timeZone: "Asia/Manila",
    passwordChangedAt: null,
    createdAt: "2026-01-01T00:00:00.000Z",
    monthReviewSeen: "2026-11",
    dashboardMode: null, shortcuts: null,
  };
  beforeEach(() => vi.clearAllMocks());

  it("writeMonthReviewSeen returns the same object when nothing changes", () => {
    expect(writeMonthReviewSeen(prefs, "2026-11")).toBe(prefs);
    expect(writeMonthReviewSeen(prefs, "2026-12")).toEqual({ ...prefs, monthReviewSeen: "2026-12" });
    expect(writeMonthReviewSeen(undefined, "2026-12")).toBeUndefined();
  });

  it("hides the card at once, sends monthReviewSeen with the device zone, and rolls back on failure", async () => {
    const qc = testClient();
    qc.setQueryData(qk.preferences(U), prefs);
    const gate = deferred<ReturnType<typeof failResult>>();
    vi.mocked(updatePreferences).mockReturnValueOnce(gate.promise as never);
    const p = new MutationObserver(qc, setMonthReviewSeenOptions(qc, U)).mutate("2026-12").catch(() => {});
    await flush();
    expect(qc.getQueryData<NotificationPreferences>(qk.preferences(U))!.monthReviewSeen).toBe("2026-12");
    gate.resolve(failResult("http") as never);
    await p;
    expect(updatePreferences).toHaveBeenCalledWith({ monthReviewSeen: "2026-12", timeZone: browserTimeZone() });
    expect(qc.getQueryData<NotificationPreferences>(qk.preferences(U))!.monthReviewSeen).toBe("2026-11");
  });

  it("a failed save leaves a newer value alone (compare-and-swap)", async () => {
    const qc = testClient();
    qc.setQueryData(qk.preferences(U), prefs);
    vi.mocked(updatePreferences).mockResolvedValueOnce(failResult("http") as never);
    const p = new MutationObserver(qc, setMonthReviewSeenOptions(qc, U)).mutate("2026-12").catch(() => {});
    await flush();
    qc.setQueryData<NotificationPreferences>(qk.preferences(U), (d) => writeMonthReviewSeen(d, "2027-01"));
    await p;
    expect(qc.getQueryData<NotificationPreferences>(qk.preferences(U))!.monthReviewSeen).toBe("2027-01");
  });

  it("success keeps the new value", async () => {
    const qc = testClient();
    qc.setQueryData(qk.preferences(U), prefs);
    vi.mocked(updatePreferences).mockResolvedValueOnce(okResult({ ...prefs, monthReviewSeen: "2026-12" }) as never);
    await new MutationObserver(qc, setMonthReviewSeenOptions(qc, U)).mutate("2026-12");
    expect(qc.getQueryData<NotificationPreferences>(qk.preferences(U))!.monthReviewSeen).toBe("2026-12");
  });
});
