import { describe, expect, it } from "vitest";
import cases from "./repeat-rule.cases.json";
import type { RepeatInfo } from "@/app/contracts/responses";
import { boardView, DEFAULT_BOARD_FILTERS } from "@/lib/boards";
import { chooseRepeat, draftOf, newDraft, planRepeat, repeatChange, type RepeatContext } from "@/lib/repeatDraft";
import { formatRule, parseRule, repeatDates } from "@/lib/repeatRule";
import { dueNote, previewDates, repeatSentence, ruleBadge, shortMonthNote } from "@/lib/repeatText";
import { finishesNow, repeatFinished, repeatProgress, repeatsText, repeatWords } from "@/lib/repeating";

/** FEAT-25. "Today" is the design's Thu 2026-12-31. */
const TODAY = "2026-12-31";
const rule = (text: string) => parseRule(text)!;

describe("the rule engine (the same cases run in the backend)", () => {
  it.each(cases.cases)("$name", ({ rrule, start, query, dates }) => {
    expect(formatRule(rule(rrule))).toBe(rrule);
    expect(repeatDates(rule(rrule), start, query)).toEqual(dates);
  });
  it.each(cases.refused)("refuses %s", (text) => expect(parseRule(text)).toBeNull());
});

describe("the words", () => {
  it.each([
    ["FREQ=DAILY", "Every day", "Daily", "Daily"],
    ["FREQ=DAILY;COUNT=6", "Every day, 6 times", "Daily · 6 times", "Daily · 6 times"],
    ["FREQ=WEEKLY;BYDAY=MO,TU,WE,TH,FR", "Every weekday, Mon to Fri", "Weekdays", "Weekdays"],
    ["FREQ=WEEKLY;BYDAY=FR", "Every week on Fri", "Weekly · Fri", "Weekly · Fri"],
    ["FREQ=WEEKLY;INTERVAL=2;BYDAY=MO,TH;UNTIL=20270330", "Every 2 weeks on Mon and Thu, until Mar 30", "Every 2 weeks · Mon, Thu", "2 wks · Mon, Thu"],
    ["FREQ=MONTHLY;BYMONTHDAY=15", "Every month on the 15th", "Monthly · 15th", "Monthly · 15th"],
    ["FREQ=MONTHLY;INTERVAL=2;BYDAY=-1FR;COUNT=6", "Every 2 months on the last Friday, 6 times", "Every 2 months · last Fri", "2 mo · last Fri"],
    ["FREQ=MONTHLY;BYMONTHDAY=-1", "Every month on the last day", "Monthly · last day", "Monthly · last day"],
    ["FREQ=YEARLY;BYMONTH=3;BYMONTHDAY=3", "Every year on March 3", "Yearly · Mar 3", "Yearly · Mar 3"],
  ])("%s", (text, sentence, long, short) => {
    expect(repeatSentence(rule(text), TODAY)).toBe(sentence);
    expect(ruleBadge(rule(text))).toEqual({ long, short });
  });

  it("a far end date has its year, and one time is one time", () => {
    expect(repeatSentence(rule("FREQ=DAILY;UNTIL=20280330"), TODAY)).toBe("Every day, until Mar 30, 2028");
    expect(repeatSentence(rule("FREQ=DAILY;COUNT=1"), TODAY)).toBe("Every day, 1 time");
  });

  it("preview dates say when a short month moved them", () => {
    const monthly = rule("FREQ=MONTHLY;BYMONTHDAY=28,29,30,31;BYSETPOS=-1");
    expect(previewDates(monthly, "2027-01-31", TODAY).map((d) => [d.label, d.tag])).toEqual([
      ["Sun, Jan 31", null],
      ["Sun, Feb 28", "last day"],
      ["Wed, Mar 31", null],
    ]);
    expect(shortMonthNote(monthly)).toBe("Months with fewer days use their last day.");
    expect(previewDates(rule("FREQ=YEARLY;BYMONTH=3;BYMONTHDAY=3"), TODAY, TODAY)[0].label).toBe("Wed, Mar 3, 2027");
    const leap = formatRule({ freq: "year", month: 2, day: 29, interval: 1, end: { kind: "never" } });
    expect(previewDates(rule(leap), TODAY, TODAY)[0].tag).toBe("no 29th");
    expect(shortMonthNote(rule(leap))).toBe("In years without Feb 29 it uses Feb 28.");
  });

  it("a due date that isn't a repeat day", () => {
    expect(dueNote("2027-01-02", "2027-01-04", TODAY)).toBe(
      "Due date is Sat, Jan 2, which isn’t a repeat day, so it starts on Mon, Jan 4."
    );
    expect(dueNote("2027-01-04", "2027-01-04", TODAY)).toBeNull();
    expect(dueNote(null, "2027-01-04", TODAY)).toBeNull();
  });
});

describe("the form", () => {
  const plan = (d: Parameters<typeof planRepeat>[0], due: string | null = null) => planRepeat(d, due, TODAY);

  it("presets follow the due date, else today", () => {
    expect(formatRule(plan(newDraft("weekly", TODAY)).rule!)).toBe("FREQ=WEEKLY;BYDAY=TH");
    expect(formatRule(plan(newDraft("weekly", TODAY), "2027-01-01").rule!)).toBe("FREQ=WEEKLY;BYDAY=FR");
    expect(formatRule(plan(newDraft("monthly", TODAY), "2027-01-15").rule!)).toBe("FREQ=MONTHLY;BYMONTHDAY=15");
    expect(plan(newDraft("never", TODAY)).rule).toBeNull();
  });

  it("Custom opens with the preset that was picked", () => {
    const d = chooseRepeat(newDraft("monthly", TODAY), "custom", "2027-01-15");
    expect(d).toMatchObject({ choice: "custom", unit: "month", monthOn: "day", monthDay: 15, interval: 1 });
    expect(chooseRepeat(newDraft("never", TODAY), "custom", "2027-01-15").weekdays).toEqual([5]);
  });

  it("says what is wrong", () => {
    const custom = newDraft("custom", TODAY);
    expect(plan({ ...custom, weekdays: [] }).problem).toEqual({ field: "repeat_days", message: "Pick at least one day." });
    expect(plan({ ...custom, ends: "until" }).problem?.message).toBe("Pick an end date.");
    expect(plan({ ...custom, ends: "until", until: "2026-12-30" }).problem?.message).toBe(
      "End date is before the first repeat (Thu, Dec 31)."
    );
    expect(plan({ ...custom, ends: "until", until: TODAY }).problem).toBeNull();
  });

  it("a saved rule reads back as its preset, or as Custom", () => {
    for (const { rrule, start } of cases.cases) expect(formatRule(planRepeat(draftOf(rrule, start), start, start).rule!)).toBe(rrule);
    expect(draftOf("FREQ=WEEKLY;BYDAY=FR", "2027-01-01").choice).toBe("weekly");
    expect(draftOf("FREQ=WEEKLY;BYDAY=FR", "2027-01-02").choice).toBe("custom");
    // "The 31st" stays the 31st while its February copy is edited.
    expect(draftOf("FREQ=MONTHLY;BYMONTHDAY=28,29,30,31;BYSETPOS=-1", "2027-02-28")).toMatchObject({ choice: "custom", monthDay: 31 });
    expect(draftOf(null, TODAY).choice).toBe("never");
  });

  it("editing sends only a changed schedule, from the earliest day it can start", () => {
    const saved: RepeatContext = { rrule: "FREQ=DAILY;COUNT=6", minStart: "2027-01-01", done: 3, counted: 3 };
    const draft = draftOf(saved.rrule, TODAY);
    const at = (d: typeof draft) => planRepeat(d, TODAY, TODAY, saved);
    expect(repeatChange(at(draft), saved, false)).toBeNull();
    expect(repeatChange(at(draft), saved, true)).toEqual({ rrule: "FREQ=DAILY;COUNT=6", start: "2027-01-01" });
    expect(repeatChange(at({ ...draft, count: 8 }), saved, false)).toEqual({ rrule: "FREQ=DAILY;COUNT=8", start: "2027-01-01" });
    expect(repeatChange(at({ ...draft, choice: "never" }), saved, false)).toEqual({ rrule: null });
    expect(at({ ...draft, count: 3 }).finishes).toBe(true);
    expect(at({ ...draft, count: 4 }).finishes).toBe(false);
    const oneOff = { ...saved, rrule: null };
    expect(repeatChange(planRepeat(newDraft("never", TODAY), TODAY, TODAY, oneOff), oneOff, true)).toBeNull();
  });
});

describe("rows", () => {
  const row = (status: "Pending" | "Complete", o: Partial<RepeatInfo> = {}) => ({
    task_id: "t",
    title: "Water the plants",
    status,
    repeat: {
      template_id: "T", every: "Day", days: null, month_day: null, occurrence_date: TODAY, due_today: true, done_today: false,
      next_date: null, missed: [], rrule: "FREQ=DAILY;COUNT=6", progress: { done: 5, total: 6 }, ...o,
    } as RepeatInfo,
  });

  it("the progress follows a tick before the server answers", () => {
    expect(repeatProgress(row("Pending"))).toEqual({ done: 5, total: 6 });
    expect(finishesNow(row("Pending"))).toBe(true);
    expect(repeatFinished(row("Complete"))).toBe(true);
    const answered = { done_today: true, progress: { done: 6, total: 6 } };
    expect(repeatFinished(row("Complete", answered))).toBe(true);
    expect(repeatProgress(row("Pending", answered))).toEqual({ done: 5, total: 6 });
    // Finished on an earlier day: its last copy.
    const past = { due_today: false, progress: { done: 6, total: 6 } };
    expect(repeatFinished(row("Complete", past))).toBe(true);
    expect(repeatFinished(row("Pending", past))).toBe(false);
    expect(repeatProgress(row("Pending", { progress: null }))).toBeNull();
  });

  it("the badge and the delete words use the rule, else the old words", () => {
    const old = { every: "Week" as const, days: ["Wednesday"], month_day: null, rrule: null };
    expect(repeatWords(old, TODAY)).toEqual({ long: "Weekly · Wed", short: "Weekly · Wed", full: "Repeats Weekly · Wed" });
    expect(repeatWords({ ...old, rrule: "FREQ=WEEKLY;INTERVAL=2;BYDAY=WE" }, TODAY)).toEqual({
      long: "Every 2 weeks · Wed", short: "2 wks · Wed", full: "Every 2 weeks on Wed",
    });
    expect(repeatsText({ ...old, rrule: "FREQ=WEEKLY;INTERVAL=2;BYDAY=WE" }, TODAY)).toBe("every 2 weeks on Wed");
  });

  it("on a board a finished repeat is a completed card once its message has shown", () => {
    const t = { ...row("Complete"), priority: "Low", due_date: null, user_id: "me", subInstances: [] } as never;
    const ctx = { now: new Date("2026-12-31T04:00:00Z"), tz: "UTC", userId: "me" };
    const held = boardView([t], DEFAULT_BOARD_FILTERS, ctx, new Map([["t", "Pending"]]));
    expect([held.repeating.length, held.done.length]).toEqual([1, 0]);
    const after = boardView([t], DEFAULT_BOARD_FILTERS, ctx);
    expect([after.repeating.length, after.done.length]).toEqual([0, 1]);
  });
});
