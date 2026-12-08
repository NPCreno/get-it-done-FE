import { describe, expect, it } from "vitest";
import {
  WRAP_PROMPT_KEY,
  devHourOverride,
  eveningPromptDue,
  markWrapPromptSeen,
  monthCardDue,
  monthReviewUnseen,
  pickPrompt,
  readWrapPromptSeen,
} from "../todayPrompts";

function memory(): Storage {
  const m = new Map<string, string>();
  return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v) } as unknown as Storage;
}

describe("RD-5 evening prompt (plan 57b §2)", () => {
  const base = { hour: 19, plannedCount: 3, today: "2026-11-25", seenDate: null };
  it("shows after 18:00 with something planned, once per local day", () => {
    expect(eveningPromptDue(base)).toBe(true);
    expect(eveningPromptDue({ ...base, hour: 18 })).toBe(true);
    expect(eveningPromptDue({ ...base, hour: 17 })).toBe(false);
    expect(eveningPromptDue({ ...base, plannedCount: 0 })).toBe(false);
    expect(eveningPromptDue({ ...base, seenDate: "2026-11-25" })).toBe(false);
    expect(eveningPromptDue({ ...base, seenDate: "2026-11-24" })).toBe(true);
  });

  it("seen is the local date in localStorage gid_wrap_prompt; unreadable storage counts as seen", () => {
    const s = memory();
    expect(readWrapPromptSeen(s, "2026-11-25")).toBeNull();
    markWrapPromptSeen(s, "2026-11-25");
    expect(s.getItem(WRAP_PROMPT_KEY)).toBe("2026-11-25");
    expect(readWrapPromptSeen(s, "2026-11-25")).toBe("2026-11-25");
    expect(readWrapPromptSeen(null, "2026-11-25")).toBe("2026-11-25");
    const throwing = { getItem: () => { throw new Error("denied"); }, setItem: () => { throw new Error("denied"); } };
    expect(readWrapPromptSeen(throwing, "2026-11-25")).toBe("2026-11-25");
    expect(() => markWrapPromptSeen(throwing, "2026-11-25")).not.toThrow();
  });

  it("the dev hour override works only outside production, for 0–23", () => {
    expect(devHourOverride("?hour=19", false)).toBe(19);
    expect(devHourOverride("?hour=19", true)).toBeNull();
    expect(devHourOverride("?hour=24", false)).toBeNull();
    expect(devHourOverride("?hour=x", false)).toBeNull();
    expect(devHourOverride("", false)).toBeNull();
  });
});

describe("RD-5 month card (plan 57b §4)", () => {
  it("asks for last month only once the preferences say this month's card is unseen", () => {
    expect(monthReviewUnseen(undefined, "2026-12")).toBe(false);
    expect(monthReviewUnseen("2026-12", "2026-12")).toBe(false);
    expect(monthReviewUnseen("2026-11", "2026-12")).toBe(true);
    expect(monthReviewUnseen(null, "2026-12")).toBe(true);
  });

  it("shows when unseen this month and last month has finished tasks", () => {
    expect(monthCardDue({ monthReviewSeen: null, currentMonth: "2026-12", previousTotal: 12 })).toBe(true);
    expect(monthCardDue({ monthReviewSeen: "2026-12", currentMonth: "2026-12", previousTotal: 12 })).toBe(false);
    expect(monthCardDue({ monthReviewSeen: "2026-11", currentMonth: "2026-12", previousTotal: 0 })).toBe(false);
    expect(monthCardDue({ monthReviewSeen: "2026-11", currentMonth: "2026-12", previousTotal: undefined })).toBe(false);
  });

  it("both qualify: the month card wins", () => {
    expect(pickPrompt(true, true)).toBe("month");
    expect(pickPrompt(false, true)).toBe("evening");
    expect(pickPrompt(true, false)).toBe("month");
    expect(pickPrompt(false, false)).toBeNull();
  });
});
