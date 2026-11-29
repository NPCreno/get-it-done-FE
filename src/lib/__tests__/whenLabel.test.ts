import { describe, expect, it } from "vitest";
import { doneLabel, finishedLabel, lastWorkedLabel, shortDate, whenLabel } from "../whenLabel";

/**
 * R3 §3: the date words of boards 08 and 09, in the user's zone. `now` is Monday 30 Nov 2026 15:30 UTC:
 * 23:30 Monday in Singapore (UTC+8), 10:30 Monday in New York (UTC−5).
 */
const NOW = new Date("2026-11-30T15:30:00Z");
const SG = "Asia/Singapore";
const NY = "America/New_York";

describe("whenLabel (due dates)", () => {
  it("Today and Tomorrow follow the local day, across midnight", () => {
    // 17:00 UTC: Tuesday 01:00 in Singapore, Monday 12:00 in New York.
    expect(whenLabel("2026-11-30T17:00:00Z", NOW, SG)).toEqual({ text: "Tomorrow", late: false });
    expect(whenLabel("2026-11-30T17:00:00Z", NOW, NY)).toEqual({ text: "Today", late: false });
    // 04:00 UTC: Monday noon in Singapore, Sunday 23:00 in New York.
    expect(whenLabel("2026-11-30T04:00:00Z", NOW, SG)).toEqual({ text: "Today", late: false });
    expect(whenLabel("2026-11-30T04:00:00Z", NOW, NY)).toEqual({ text: "Was due Sun", late: true });
  });

  it("overdue: the weekday within six days, then the date", () => {
    expect(whenLabel("2026-11-27T12:00:00Z", NOW, SG)).toEqual({ text: "Was due Fri", late: true });
    expect(whenLabel("2026-11-24T12:00:00Z", NOW, SG)).toEqual({ text: "Was due Tue", late: true });
    expect(whenLabel("2026-11-23T12:00:00Z", NOW, SG)).toEqual({ text: "Was due 23 Nov", late: true });
    expect(whenLabel("2025-11-20T12:00:00Z", NOW, SG).text).toBe("Was due 20 Nov 2025");
  });

  it("later dates read 'Thu 12 Nov', with the year outside this one; never a time", () => {
    expect(whenLabel("2026-12-03T12:00:00Z", NOW, SG).text).toBe("Thu 3 Dec");
    expect(whenLabel("2027-01-05T12:00:00Z", NOW, SG).text).toBe("Tue 5 Jan 2027");
    expect(whenLabel("2026-09-08T12:00:00Z", new Date("2026-09-01T00:00:00Z"), "UTC").text).toBe("Tue 8 Sep");
  });

  it("no date", () => {
    expect(whenLabel(null, NOW, SG)).toEqual({ text: "No date", late: false });
    expect(whenLabel("not a date", NOW, SG)).toEqual({ text: "No date", late: false });
  });
});

describe("doneLabel and finishedLabel", () => {
  it("today, yesterday, a weekday, a date, a past year", () => {
    // 20:00 UTC Sunday: Monday 04:00 in Singapore, Sunday 15:00 in New York.
    expect(doneLabel("2026-11-29T20:00:00Z", NOW, SG)).toBe("Done today");
    expect(doneLabel("2026-11-29T20:00:00Z", NOW, NY)).toBe("Done yesterday");
    expect(doneLabel("2026-11-26T12:00:00Z", NOW, SG)).toBe("Done Thu");
    expect(doneLabel("2026-11-12T12:00:00Z", NOW, SG)).toBe("Done 12 Nov");
    expect(doneLabel("2025-11-12T12:00:00Z", NOW, SG)).toBe("Done 12 Nov 2025");
    expect(doneLabel(null, NOW, SG)).toBe("Done");
    expect(finishedLabel("2026-11-26T12:00:00Z", NOW, SG)).toBe("Finished Thu");
  });
});

describe("About dates", () => {
  it("Started: 'Mon 19 Oct', with the year outside this one", () => {
    expect(shortDate("2026-10-19T09:00:00Z", NOW, SG)).toBe("Mon 19 Oct");
    expect(shortDate("2025-10-19T09:00:00Z", NOW, SG)).toBe("Sun 19 Oct 2025");
  });

  it("Last worked on: 24-hour, today / yesterday / a date", () => {
    expect(lastWorkedLabel("2026-11-30T02:40:00Z", NOW, SG)).toBe("Today, 10:40");
    expect(lastWorkedLabel("2026-11-29T10:05:00Z", NOW, SG)).toBe("Yesterday, 18:05");
    expect(lastWorkedLabel("2026-11-12T01:30:00Z", NOW, SG)).toBe("Thu 12 Nov, 09:30");
    expect(lastWorkedLabel("2026-11-30T05:00:00Z", NOW, NY)).toBe("Today, 00:00");
  });
});
