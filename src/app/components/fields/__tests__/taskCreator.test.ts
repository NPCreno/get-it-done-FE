import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { addMonths, atTime, calendarMonth, dayName, moveDay, parseTime, timeOf } from "../calendar";
import {
  fieldControl,
  groupOptions,
  optionMark,
  PRIORITY_FLAG,
  splitOptional,
  toggleDay,
  weekdayClasses,
  weekdaysEnabled,
  WEEKDAY_TOGGLES,
} from "../fieldRules";
import { firstInvalidField, TASK_DIALOG_CLASSES, TASK_FIELD_COPY, TASK_FIELD_ORDER, taskDialogCopy } from "../taskDialog";
import { createTaskSchema, TASK_MESSAGES } from "@/app/schemas/createTaskSchema";
import { createSubTaskSchema } from "@/app/schemas/createSubTaskSchema";
import { fieldDate, fieldDateTime } from "@/lib/whenLabel";
import { toCreateTaskRequest, toIso } from "@/app/contracts/mappers";
import type { TaskFormValues } from "@/app/contracts/forms";

/* R5 (plan 55-R5, board 14): the task creator's pure rules. */

describe("date labels (board 14), in two zones", () => {
  const at = new Date("2026-11-18T09:00:00.000Z");
  it("datewithtime: weekday, day, short month, 24-hour time", () => {
    expect(fieldDateTime(at, "Asia/Manila")).toBe("Wed 18 Nov, 17:00");
    expect(fieldDateTime(at, "America/New_York")).toBe("Wed 18 Nov, 04:00");
    expect(fieldDateTime(new Date("2026-11-18T23:30:00.000Z"), "Asia/Manila")).toBe("Thu 19 Nov, 07:30");
  });
  it("date: with the year", () => {
    expect(fieldDate(new Date("2026-11-16T04:00:00.000Z"), "Asia/Manila")).toBe("Mon 16 Nov 2026");
    expect(fieldDate(new Date("2026-11-16T04:00:00.000Z"), "America/New_York")).toBe("Sun 15 Nov 2026");
  });
});

describe("calendar grid", () => {
  const today = new Date(2026, 10, 16);
  const month = calendarMonth(2026, 10, { today, selected: new Date(2026, 10, 18, 17, 0), minDate: today });
  it("is Monday first and whole weeks: Nov 2026 runs Mon 26 Oct to Sun 6 Dec", () => {
    expect(month.label).toBe("November 2026");
    expect(month.cells).toHaveLength(42);
    expect(month.cells[0].key).toBe("2026-10-26");
    expect(month.cells[0].date.getDay()).toBe(1);
    expect(month.cells.at(-1)!.key).toBe("2026-12-06");
    expect(month.cells.at(-1)!.date.getDay()).toBe(0);
  });
  it("marks other-month days, today and the selected day", () => {
    expect(month.cells.slice(0, 6).every((c) => c.outside)).toBe(true);
    expect(month.cells[6]).toMatchObject({ day: 1, outside: false });
    expect(month.cells.filter((c) => c.today).map((c) => c.key)).toEqual(["2026-11-16"]);
    expect(month.cells.filter((c) => c.selected).map((c) => c.key)).toEqual(["2026-11-18"]);
  });
  it("keeps the rule: no day before today", () => {
    expect(month.cells.find((c) => c.key === "2026-11-15")!.disabled).toBe(true);
    expect(month.cells.find((c) => c.key === "2026-11-16")!.disabled).toBe(false);
  });
  it("a month that starts on Monday has no leading days; February 2027 is four weeks", () => {
    const feb = calendarMonth(2027, 1, { today });
    expect(feb.cells[0].key).toBe("2027-02-01");
    expect(feb.cells).toHaveLength(28);
  });
  it("moves months and days", () => {
    expect(addMonths(2026, 11, 1)).toEqual({ year: 2027, month: 0 });
    expect(addMonths(2026, 0, -1)).toEqual({ year: 2025, month: 11 });
    expect(moveDay(new Date(2026, 10, 30), "ArrowRight")!.getDate()).toBe(1);
    expect(moveDay(new Date(2026, 10, 30), "ArrowUp")!.getDate()).toBe(23);
    expect(moveDay(new Date(2026, 10, 30), "Enter")).toBeNull();
    expect(dayName(new Date(2026, 10, 18))).toBe("Wednesday 18 November 2026");
  });
  it("reads 24-hour times", () => {
    expect(parseTime("17:00")).toEqual({ hours: 17, minutes: 0 });
    expect(parseTime("7:05")).toEqual({ hours: 7, minutes: 5 });
    expect(parseTime("1730")).toEqual({ hours: 17, minutes: 30 });
    expect(parseTime("24:00")).toBeNull();
    expect(parseTime("5 pm")).toBeNull();
    expect(timeOf(atTime(new Date(2026, 10, 18), { hours: 17, minutes: 0 }))).toBe("17:00");
  });
});

describe("dropdown marks and groups", () => {
  it("priority flags, never red; project dots; nothing for status or repeat", () => {
    expect(optionMark({ name: "Low" })).toEqual({ kind: "flag", level: "low" });
    expect(optionMark({ name: "High" })).toEqual({ kind: "flag", level: "high" });
    expect(optionMark({ name: "Website refresh", color: "#219EBC", project_id: "p1" })).toEqual({ kind: "dot", color: "#219EBC" });
    expect(optionMark({ name: "Pending" })).toBeNull();
    expect(optionMark({ name: "Week" })).toBeNull();
    expect(PRIORITY_FLAG.low).toEqual({ className: "text-secondary", filled: false });
    expect(PRIORITY_FLAG.medium).toEqual({ className: "text-primary", filled: false });
    expect(PRIORITY_FLAG.high).toEqual({ className: "text-accent-text", filled: true });
    for (const f of Object.values(PRIORITY_FLAG)) expect(f.className).not.toMatch(/error|danger|red/);
  });
  it('lists "Shared with me" after the ungrouped options', () => {
    const groups = groupOptions<{ name: string; group?: string }>([
      { name: "Team plan", group: "Shared with me" },
      { name: "Website refresh" },
      { name: "Move flat" },
    ]);
    expect(groups.map((g) => g.group)).toEqual([null, "Shared with me"]);
    expect(groups[0].options.map((o) => o.name)).toEqual(["Website refresh", "Move flat"]);
    expect(groupOptions<{ name: string; group?: string }>([{ name: "A" }])).toHaveLength(1);
  });
});

describe("labels and controls", () => {
  it('splits a trailing " (optional)"', () => {
    expect(splitOptional("Description (optional)")).toEqual({ text: "Description", optional: true });
    expect(splitOptional("Task title")).toEqual({ text: "Task title", optional: false });
  });
  it("the control is 44 px, error swaps to the 2 px border, disabled at 0.5", () => {
    expect(fieldControl()).toContain("min-h-[var(--h-field)]");
    expect(fieldControl(true)).toContain("border-2 border-error px-[13px]");
    expect(fieldControl()).toContain("disabled:opacity-50");
    expect(fieldControl()).not.toContain("disabled:opacity-45");
  });
});

describe("weekday toggles", () => {
  it("M T W T F S S, named Monday…Sunday", () => {
    expect(WEEKDAY_TOGGLES.map((d) => d.label).join("")).toBe("MTWTFSS");
    expect(WEEKDAY_TOGGLES.map((d) => d.value)).toEqual(["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"]);
  });
  it("toggle on and off; enabled only for Week", () => {
    expect(toggleDay(["Monday"], "Friday")).toEqual(["Monday", "Friday"]);
    expect(toggleDay(["Monday", "Friday"], "Monday")).toEqual(["Friday"]);
    expect(weekdaysEnabled("Week")).toBe(true);
    expect(weekdaysEnabled("Day")).toBe(false);
    expect(weekdaysEnabled("")).toBe(false);
    expect(weekdayClasses(true)).toContain("bg-accent-fill");
    expect(weekdayClasses(false)).toContain("border-border-strong");
    expect(weekdayClasses(false)).toContain("h-11");
  });
});

const empty: Record<string, unknown> = {
  title: "",
  description: undefined,
  priority: "",
  status: "",
  isRecurring: false,
  repeat_every: "",
  repeat_days: [],
  start_date: null,
};
const errorsOf = async (schema: typeof createTaskSchema, v: Record<string, unknown>) => {
  try {
    await schema.validate(v, { abortEarly: false });
    return {};
  } catch (e) {
    // Formik keeps the first message per field, in yup's order.
    const out: Record<string, string> = {};
    for (const i of (e as { inner: { path: string; message: string }[] }).inner) out[i.path] ??= i.message;
    return out;
  }
};

describe("validation messages", () => {
  it("Create with nothing filled: title, priority and status together", async () => {
    expect(await errorsOf(createTaskSchema, empty)).toEqual({
      title: "Give the task a title.",
      priority: "Pick a priority.",
      status: "Pick a status.",
    });
  });
  it("title length, description length", async () => {
    expect((await errorsOf(createTaskSchema, { ...empty, title: "W" })).title).toBe("Use at least 2 characters.");
    expect((await errorsOf(createTaskSchema, { ...empty, title: "x".repeat(101) })).title).toBe("Use 100 characters or fewer.");
    expect((await errorsOf(createTaskSchema, { ...empty, title: "Ok", description: "a" })).description).toBe("Use at least 2 characters.");
  });
  it("recurring: how often, days for Week, start date", async () => {
    const e = await errorsOf(createTaskSchema, { ...empty, title: "Ok", priority: "Low", status: "Pending", isRecurring: true });
    expect(e).toEqual({ repeat_every: TASK_MESSAGES.repeatEvery, start_date: "Pick a start date." });
    const w = await errorsOf(createTaskSchema, {
      ...empty, title: "Ok", priority: "Low", status: "Pending", isRecurring: true, repeat_every: "Week", start_date: new Date().toISOString(),
    });
    expect(w).toEqual({ repeat_days: "Pick at least one day." });
    expect(TASK_MESSAGES.repeatEvery).toBe("Pick how often it repeats.");
  });
  it("subtask voice", async () => {
    const sub = async (title: string) => {
      try {
        await createSubTaskSchema.validate({ title }, { abortEarly: false });
        return null;
      } catch (e) {
        return (e as { inner: { message: string }[] }).inner[0].message;
      }
    };
    expect(await sub("")).toBe("Give the subtask a title.");
    expect(await sub("a")).toBe("Use at least 2 characters.");
    expect(await sub("ok")).toBeNull();
  });
});

describe("the dialog", () => {
  it("create copy (board) and edit copy (proposed)", () => {
    expect(taskDialogCopy(false)).toEqual({ title: "Add new task", description: "Create a new task to track your work.", submit: "Create task" });
    expect(taskDialogCopy(true)).toEqual({ title: "Edit task", description: "Change the details, then save.", submit: "Save changes" });
    expect(TASK_FIELD_COPY.description).toEqual({ label: "Description (optional)", placeholder: "Add any details you'll want later" });
    expect(TASK_FIELD_COPY.due.placeholder).toBe("Select date and time");
  });
  it("focuses the first invalid field in form order", () => {
    expect(firstInvalidField({ status: "x", title: "y", priority: "z" })).toBe("title");
    expect(firstInvalidField({ status: "x", priority: "z" })).toBe("priority");
    expect(firstInvalidField({ repeat_days: ["Pick at least one day."], start_date: "x" })).toBe("repeat_days");
    expect(firstInvalidField({ repeat_days: [] })).toBeNull();
    expect(firstInvalidField({})).toBeNull();
    expect(TASK_FIELD_ORDER.indexOf("due_date")).toBeLessThan(TASK_FIELD_ORDER.indexOf("repeat_every"));
  });
  it("footer: stacked with the primary on top below 600 px, a right-aligned row from 600 px", () => {
    expect(TASK_DIALOG_CLASSES.footer).toContain("flex-col-reverse");
    expect(TASK_DIALOG_CLASSES.footer).toContain("min-[600px]:flex-row");
    expect(TASK_DIALOG_CLASSES.footer).toContain("min-[600px]:justify-end");
    expect(TASK_DIALOG_CLASSES.footerButton).toBe("w-full min-[600px]:w-auto");
    expect(TASK_DIALOG_CLASSES.content).toContain("w-[560px]");
    expect(TASK_DIALOG_CLASSES.content).toContain("max-[599px]:rounded-b-none");
  });
});

/** The date fields still send local midnight (BUG-09b): a calendar day → InputBox's ISO string → `toIso`. */
const ZONES = [
  { tz: "America/New_York", start: "2026-11-30T05:00:00.000Z" },
  { tz: "Asia/Manila", start: "2026-11-29T16:00:00.000Z" },
] as const;
for (const z of ZONES) {
  describe(`date fields send local midnight in ${z.tz}`, () => {
    let prev: string | undefined;
    beforeAll(() => {
      prev = process.env.TZ;
      process.env.TZ = z.tz;
    });
    afterAll(() => {
      if (prev === undefined) delete process.env.TZ;
      else process.env.TZ = prev;
    });
    it("a picked day goes out as that day's local midnight", () => {
      const cell = calendarMonth(2026, 10, { today: new Date(2026, 10, 1) }).cells.find((c) => c.key === "2026-11-30")!;
      // `date` type: the day itself (atTime with no time), as InputBox hands it on.
      const picked = atTime(cell.date, { hours: 0, minutes: 0 }).toISOString();
      expect(picked).toBe(z.start);
      expect(toIso(picked)).toBe(z.start);
      const v = {
        title: "Water", description: "", priority: "Low", status: "Pending", project: "", project_id: "", project_title: "",
        project_color: "", due_date: null, isRecurring: true, repeat_every: "Day", repeat_days: [], start_date: picked, end_date: null,
      } as TaskFormValues;
      expect(toCreateTaskRequest(v).start_date).toBe(z.start);
      expect(fieldDate(picked, z.tz)).toBe("Mon 30 Nov 2026");
    });
  });
}
