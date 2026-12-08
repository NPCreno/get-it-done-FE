import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { WRAP_COPY, WRAP_TITLE_TEXT, longDateLabel, ofDoneToday, streakLine } from "../wrapCopy";

/** RD-5 (board 19 "Wrap up the day", plan 57b §2, §7). */
describe("wrap up the day copy", () => {
  it("pins every string, word for word", () => {
    expect(WRAP_COPY).toEqual({
      title: { lead: "That's a ", em: "wrap", tail: "." },
      finishedLabel: "Finished today",
      leftLabel: "Left for later:",
      move: "Move to tomorrow",
      close: "Close the day",
      moved: "Moved to tomorrow.",
      undo: "Undo",
      evening: {
        title: "Ready to wrap up the day?",
        body: "See what you finished and move the rest to tomorrow.",
        action: "Wrap up the day",
        dismiss: "Dismiss",
      },
    });
    expect(WRAP_TITLE_TEXT).toBe("That's a wrap.");
  });

  it("the big number's tail", () => {
    expect(ofDoneToday(6)).toBe("of 6 done today");
    expect(ofDoneToday(0)).toBe("of 0 done today");
  });

  it("the streak line: none at 0, day 1, N days, and the longest", () => {
    expect(streakLine(0, false)).toBeNull();
    expect(streakLine(1, true)).toBe("Day 1 of a new streak.");
    expect(streakLine(2, false)).toBe("2 days in a row.");
    expect(streakLine(10, true)).toBe("10 days in a row. Your longest streak yet.");
  });

  it("the date line from the local date (the CSS sets it in capitals)", () => {
    expect(longDateLabel("2026-11-25")).toBe("Wednesday 25 November");
    expect(longDateLabel("2026-12-01")).toBe("Tuesday 1 December");
    expect(longDateLabel("2027-01-03")).toBe("Sunday 3 January");
  });

  it("the dialog: recurring rows get no button; the label shows once; Close changes no data", () => {
    const src = readFileSync(join(__dirname, "..", "WrapDialog.tsx"), "utf8");
    expect(src).toMatch(/t\.recurring \? null :/);
    expect(src).toMatch(/i === 0 \? <b>\{WRAP_COPY\.leftLabel\}<\/b> : null/);
    expect(src).toMatch(/onClick=\{\(\) => onOpenChange\(false\)\}>\s*\{WRAP_COPY\.close\}/);
  });
});
