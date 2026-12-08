import { describe, expect, it } from "vitest";
import { moveToTomorrow } from "../moveToTomorrow";
import { localParts } from "../whenLabel";

/** RD-5 (plan 57b §2.6, §7): "Move to tomorrow" keeps the local clock time in the zone. */
describe("moveToTomorrow", () => {
  it("the same local time tomorrow (Manila, UTC+8, no DST)", () => {
    // 09:30 Manila on 25 Nov = 01:30 UTC.
    expect(moveToTomorrow("2026-11-25T01:30:00.000Z", "Asia/Manila")).toBe("2026-11-26T01:30:00.000Z");
  });

  it("moves the LOCAL date: 07:00 Manila on the 26th is still the 25th in UTC", () => {
    expect(moveToTomorrow("2026-11-25T23:00:00.000Z", "Asia/Manila")).toBe("2026-11-26T23:00:00.000Z");
  });

  it("across a month end and a year end", () => {
    expect(moveToTomorrow("2026-11-30T10:00:00.000Z", "UTC")).toBe("2026-12-01T10:00:00.000Z");
    expect(moveToTomorrow("2026-12-31T22:15:00.000Z", "UTC")).toBe("2027-01-01T22:15:00.000Z");
  });

  it("America/New_York in March: 09:00 EST stays 09:00 EDT (23 hours later)", () => {
    // DST starts on Sunday 14 March 2027 at 02:00. 09:00 EST on the 13th = 14:00 UTC; 09:00 EDT = 13:00 UTC.
    const next = moveToTomorrow("2027-03-13T14:00:00.000Z", "America/New_York");
    expect(next).toBe("2027-03-14T13:00:00.000Z");
    const p = localParts(new Date(next), "America/New_York");
    expect([p.day, p.hour, p.minute]).toEqual([14, 9, 0]);
  });

  it("America/New_York in November: 09:00 EDT stays 09:00 EST (25 hours later)", () => {
    // DST ends on Sunday 7 November 2027. 09:00 EDT on the 6th = 13:00 UTC; 09:00 EST on the 7th = 14:00 UTC.
    expect(moveToTomorrow("2027-11-06T13:00:00.000Z", "America/New_York")).toBe("2027-11-07T14:00:00.000Z");
  });

  it("a time inside tomorrow's spring-forward gap lands just after it", () => {
    // 02:30 on 13 March (EST) = 07:30 UTC; 02:30 on the 14th doesn't exist, so 03:30 EDT = 07:30 UTC.
    const next = moveToTomorrow("2027-03-13T07:30:00.000Z", "America/New_York");
    const p = localParts(new Date(next), "America/New_York");
    expect([p.day, p.hour, p.minute]).toEqual([14, 3, 30]);
  });

  it("keeps seconds and milliseconds", () => {
    expect(moveToTomorrow("2026-11-25T01:30:42.123Z", "Asia/Manila")).toBe("2026-11-26T01:30:42.123Z");
  });
});
