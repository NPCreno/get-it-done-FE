import { newDraft, planRepeat } from "@/lib/repeatDraft";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { localMidnight, toCreateProjectRequest, toCreateTaskRequest, toIso } from "../mappers";
import { CreateProjectRequestSchema, CreateTaskRequestSchema } from "../requests";
import type { ProjectFormValues, TaskFormValues } from "../forms";

/**
 * BUG-09b: a date picked without a time is sent as LOCAL midnight, in every zone.
 *
 * How the zone is set: Node re-reads `process.env.TZ` whenever it is assigned (Node ≥ 13, every platform,
 * also inside vitest's worker), so each `describe` sets it in `beforeAll` and puts the old value back in
 * `afterAll`. The `getTimezoneOffset` guard below fails the block if the switch ever stops working, so a
 * silent no-op can't make these pass in the machine's own zone. Dates are created inside the tests only,
 * never at module load, because they must be built after the zone is set.
 */
const ZONES = [
  {
    tz: "America/New_York",
    novOffset: 300, // UTC−5 in November
    nov30: "2026-11-30T05:00:00.000Z",
    dec31: "2026-12-31T05:00:00.000Z",
    jul1: "2026-07-01T04:00:00.000Z", // EDT, UTC−4
    nov30at14: "2026-11-30T19:00:00.000Z",
  },
  {
    tz: "Asia/Manila",
    novOffset: -480, // UTC+8, no DST
    nov30: "2026-11-29T16:00:00.000Z",
    dec31: "2026-12-30T16:00:00.000Z",
    jul1: "2026-06-30T16:00:00.000Z",
    nov30at14: "2026-11-30T06:00:00.000Z",
  },
] as const;

/** Every day from Nov 30 to `until`. */
const recurring = (until: string) => {
  const repeat = { ...newDraft("custom", "2026-11-30"), unit: "day", ends: "until", until } as const;
  const values = {
    project_id: "",
    project_title: "",
    project_color: "",
    project: "",
    title: "Water the plants",
    description: "",
    priority: "Medium",
    status: "Pending",
    due_date: null,
    repeat,
  } satisfies TaskFormValues;
  return toCreateTaskRequest(values, { repeat: planRepeat(repeat, null, "2026-11-30") });
};

const project = (over: Partial<ProjectFormValues> = {}): ProjectFormValues => ({
  title: "Garden",
  description: "",
  color: "#22c55e",
  colorLabel: "Green",
  due_date: "2026-11-30",
  ...over,
});

for (const zone of ZONES) {
  describe(`date-only values in ${zone.tz}`, () => {
    const previous = process.env.TZ;
    beforeAll(() => {
      process.env.TZ = zone.tz;
    });
    afterAll(() => {
      if (previous === undefined) delete process.env.TZ;
      else process.env.TZ = previous;
    });

    it("runs in the zone it names (guard)", () => {
      expect(new Date(2026, 10, 30).getTimezoneOffset()).toBe(zone.novOffset);
    });

    it("a YYYY-MM-DD string becomes local midnight of that day", () => {
      expect(toIso("2026-11-30")).toBe(zone.nov30);
      expect(toIso("2026-07-01")).toBe(zone.jul1);
      const back = new Date(toIso("2026-11-30")!);
      expect([back.getFullYear(), back.getMonth(), back.getDate(), back.getHours(), back.getMinutes()]).toEqual([2026, 10, 30, 0, 0]);
    });

    it("datetime-local strings, full ISO strings and Date objects are unchanged", () => {
      expect(toIso("2026-11-30T14:00")).toBe(zone.nov30at14);
      expect(toIso("2026-11-30T14:00")).toBe(new Date("2026-11-30T14:00").toISOString());
      expect(toIso("2026-11-30T00:00:00.000Z")).toBe("2026-11-30T00:00:00.000Z");
      expect(toIso("2026-11-30T09:15:00+08:00")).toBe("2026-11-30T01:15:00.000Z");
      expect(toIso(new Date("2026-11-30T00:00:00.000Z"))).toBe("2026-11-30T00:00:00.000Z");
    });

    it("empty and invalid values give undefined", () => {
      for (const bad of ["", null, undefined, "not a date", "2026-02-31", "2026-13-01", "2026-00-10"]) {
        expect(toIso(bad)).toBeUndefined();
      }
      expect(localMidnight("2026-02-29")).toBeNull(); // not a leap year
      expect(localMidnight("2028-02-29")?.getDate()).toBe(29);
      expect(localMidnight("0099-01-01")?.getFullYear()).toBe(99); // not 1999
    });

    it("the recurring create mapper sends local-midnight start_date and end_date", () => {
      const draft = recurring("2026-12-31");
      expect(draft.start_date).toBe(zone.nov30);
      expect(draft.end_date).toBe(zone.dec31);
      expect(draft.due_date).toBeUndefined();
      expect(CreateTaskRequestSchema.safeParse(draft).success).toBe(true);
    });

    it("an end date on the start day is still valid (same instant, not a day earlier)", () => {
      const draft = recurring("2026-11-30");
      expect(draft.end_date).toBe(draft.start_date);
      expect(CreateTaskRequestSchema.safeParse(draft).success).toBe(true);
    });

    it("a project due date picked as a day is local midnight", () => {
      const draft = toCreateProjectRequest(project());
      expect(draft.due_date).toBe(zone.nov30);
      expect(CreateProjectRequestSchema.safeParse(draft).success).toBe(true);
    });
  });
}
