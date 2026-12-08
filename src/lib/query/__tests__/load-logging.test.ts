import { QueryObserver } from "@tanstack/react-query";
import { afterEach, describe, expect, it, vi } from "vitest";
import { monthSpec } from "../specs";
import { deferred, failResult, flush, testClient } from "./helpers";

vi.mock("@/app/api/taskRequests", () => ({
  getMonth: vi.fn(),
  getToday: vi.fn(),
  getTasksByUser: vi.fn(),
  getTasksByProject: vi.fn(),
  getDashboardData: vi.fn(),
  getTaskCompletionTrend: vi.fn(),
  getTaskDistributionData: vi.fn(),
  getStreakCount: vi.fn(),
}));
vi.mock("@/app/api/projectsRequests", () => ({ getProjectsForUser: vi.fn(), getProjectById: vi.fn() }));
vi.mock("@/app/api/userRequests", () => ({ getUser: vi.fn() }));

import { getMonth } from "@/app/api/taskRequests";

afterEach(() => vi.restoreAllMocks());

describe("query error logging", () => {
  it("logs only [query] <resource> <kind> <status>: no ids, months or message text", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => undefined);
    vi.mocked(getMonth).mockResolvedValue({ ...failResult("http"), message: "SECRET-MESSAGE" } as never);
    const qc = testClient();
    const obs = new QueryObserver(qc, monthSpec("USER-SENTINEL", "MONTH-SENTINEL", "Asia/ZONE-SENTINEL"));
    const unsub = obs.subscribe(() => undefined);
    await new Promise((r) => setTimeout(r, 40));
    const calls = warn.mock.calls.filter((c) => c[0] === "[query]");
    expect(calls).toEqual([["[query]", "analytics.month", "http", 500]]);
    const text = JSON.stringify(warn.mock.calls);
    for (const s of ["USER-SENTINEL", "MONTH-SENTINEL", "ZONE-SENTINEL", "SECRET-MESSAGE"]) expect(text).not.toContain(s);
    unsub();
  });

  it("a cancelled query logs nothing", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => undefined);
    const d = deferred<never>();
    vi.mocked(getMonth).mockReturnValue(d.promise as never);
    const qc = testClient();
    const spec = monthSpec("USER-SENTINEL", "2026-11", "UTC");
    const obs = new QueryObserver(qc, spec);
    const unsub = obs.subscribe(() => undefined);
    await flush();
    await qc.cancelQueries({ queryKey: spec.queryKey });
    d.resolve({ ...failResult("aborted") } as never);
    await flush();
    await flush();
    expect(warn.mock.calls.filter((c) => c[0] === "[query]")).toHaveLength(0);
    unsub();
  });
});
