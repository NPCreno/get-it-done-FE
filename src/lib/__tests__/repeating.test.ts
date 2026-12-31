import { describe, expect, it } from "vitest";
import type { RepeatInfo } from "@/app/contracts/responses";
import { DEFAULT_FILTER_SET, boardView, DEFAULT_BOARD_FILTERS, type BoardTask } from "@/lib/boards";
import {
  allDoneLine,
  dayLabel,
  fullDayLabel,
  repeatBadge,
  repeatCounts,
  repeatDeleteCopy,
  repeatMatches,
  copyDue,
  dueDayText,
  localDate,
  repeatMeta,
  repeatView,
  repeatsText,
  sortRepeating,
  splitRepeating,
  type RepeatRow,
} from "@/lib/repeating";

const info = (o: Partial<RepeatInfo> = {}): RepeatInfo => ({
  template_id: "TMP-1",
  every: "Day",
  days: null,
  month_day: null,
  occurrence_date: "2026-12-16",
  due_today: true,
  done_today: false,
  next_date: "2026-12-17",
  missed: [],
  rrule: null,
  progress: null,
  ...o,
});

type Row = BoardTask & { completedAt?: string | null; createdAt?: string; updatedAt?: string };
const row = (id: string, title: string, repeat: RepeatInfo | null, o: Partial<Row> = {}): Row => ({
  task_id: id,
  title,
  status: "Pending",
  priority: "Low",
  due_date: null,
  assignee_id: null,
  subInstances: [],
  repeat,
  user_id: "me",
  ...o,
});
const R = (r: Row) => r as RepeatRow<Row>;

describe("BUG-10 repeating rules", () => {
  it("splits repeating rows from plain ones, keeping order", () => {
    const { plain, repeating } = splitRepeating([row("a", "A", null), row("b", "B", info()), row("c", "C", null)]);
    expect(plain.map((t) => t.task_id)).toEqual(["a", "c"]);
    expect(repeating.map((t) => t.task_id)).toEqual(["b"]);
  });

  it("badges and sentences", () => {
    expect(repeatBadge(info())).toBe("Daily");
    expect(repeatBadge(info({ every: "Week", days: ["Wednesday"] }))).toBe("Weekly · Wed");
    expect(repeatBadge(info({ every: "Week", days: ["Thursday", "Monday"] }))).toBe("Mon, Thu");
    expect(repeatBadge(info({ every: "Week", days: ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday"] }))).toBe("Weekdays");
    expect(repeatBadge(info({ every: "Month", month_day: 15 }))).toBe("Monthly · 15th");
    expect(repeatsText(info({ every: "Week", days: ["Monday", "Thursday"] }))).toBe("every Mon and Thu");
    expect(dayLabel("2026-12-17")).toBe("Thu 17");
    expect(fullDayLabel("2026-12-14")).toBe("Mon 14 Dec");
  });

  it("meta: the due day on every row (Dec 24 feedback)", () => {
    expect(repeatMeta(R(row("a", "A", info())))).toEqual({ text: "Due today, Wed 16 Dec", accent: true });
    const done = R(row("b", "B", info({ every: "Week", days: ["Wednesday"], next_date: "2026-12-23" }), { status: "Complete", completedAt: "2026-12-16T00:12:00Z" }));
    expect(repeatMeta(done, "Asia/Manila").text).toBe("Done 08:12 · Next due Wed 23 Dec");
    const daily = R(row("b2", "B2", info(), { status: "Complete", completedAt: "2026-12-16T00:12:00Z" }));
    expect(repeatMeta(daily, "Asia/Manila", "2026-12-16").text).toBe("Done 08:12 · Next due tomorrow, Thu 17 Dec");
    const notDue = R(row("c", "C", info({ due_today: false, occurrence_date: "2026-12-17", next_date: "2026-12-17" })));
    expect(repeatMeta(notDue).text).toBe("Due Thu 17 Dec");
    expect(repeatMeta(notDue, undefined, "2026-12-16").text).toBe("Due tomorrow, Thu 17 Dec");
    expect(repeatMeta(notDue, undefined, "2026-12-14").text).toBe("Due Thu 17 Dec");
    expect(repeatMeta(R(row("d", "D", info({ due_today: false, next_date: null })))).text).toBe("No more repeats");
  });

  it("order: due today open, then done today, then not due by date", () => {
    const rows = [
      R(row("n2", "Later", info({ due_today: false, occurrence_date: "2026-12-20" }))),
      R(row("d", "Done", info(), { status: "Complete" })),
      R(row("n1", "Soon", info({ due_today: false, occurrence_date: "2026-12-17" }))),
      R(row("o", "Open", info())),
    ];
    expect(sortRepeating(rows).map((t) => t.task_id)).toEqual(["o", "d", "n1", "n2"]);
    expect(repeatCounts(rows)).toBe("1 due today · 4 total");
  });

  it("shows three, then Show N more repeating", () => {
    expect(repeatView([1, 2, 3, 4, 5], false)).toEqual({ shown: [1, 2, 3], toggle: "Show 2 more repeating" });
    expect(repeatView([1, 2, 3, 4, 5], true).toggle).toBe("Show fewer");
    expect(repeatView([1, 2], false).toggle).toBeNull();
  });

  it("all-done line names the next one", () => {
    const rows = [
      R(row("a", "Sweep", info({ next_date: "2026-12-17" }), { status: "Complete" })),
      R(row("b", "Water plants", info({ due_today: false, occurrence_date: "2026-12-17" }))),
    ];
    expect(allDoneLine(rows)).toBe("Repeating done for today · Next: Sweep, Thu 17 Dec");
    expect(allDoneLine([R(row("c", "C", info()))])).toBeNull();
  });

  it("delete dialog copy", () => {
    const c = repeatDeleteCopy(R(row("a", "Sweep floor", info())));
    expect(c.title).toBe("Delete “Sweep floor”?");
    expect(c.body).toBe("This task repeats daily.");
    expect(c.oneDetail).toBe("Removes today, Wed 16 Dec. It comes back tomorrow.");
  });

  it("board filters on the pinned block", () => {
    const ctx = { today: "2026-12-16", userId: "me" };
    const missed = R(row("m", "M", info({ missed: [{ task_id: "x", date: "2026-12-15" }] })));
    const done = R(row("d", "D", info(), { status: "Complete" }));
    const sun = R(row("s", "S", info({ due_today: false, occurrence_date: "2026-12-20" })));
    const next = R(row("n", "N", info({ due_today: false, occurrence_date: "2026-12-22" })));
    const f = (o: Partial<typeof DEFAULT_FILTER_SET>) => ({ ...DEFAULT_FILTER_SET, ...o });
    const pass = (o: Partial<typeof DEFAULT_FILTER_SET>) => [missed, done, sun, next].filter((t) => repeatMatches(t, f(o), ctx)).map((t) => t.task_id);
    expect(pass({ due: ["none"] })).toEqual([]);
    expect(pass({ due: ["overdue"] })).toEqual(["m"]);
    expect(pass({ due: ["today"] })).toEqual(["m", "d"]);
    expect(pass({ due: ["week"] })).toEqual(["m", "d", "s"]);
    expect(pass({ status: ["Pending", "Overdue"] })).toEqual(["m", "s", "n"]);
    expect(pass({ status: ["Complete"] })).toEqual(["d"]);
  });

  it("boardView keeps repeating rows out of the cards", () => {
    const tasks = [row("a", "Card", null), row("b", "Rep", info())];
    const v = boardView(tasks, DEFAULT_BOARD_FILTERS, { now: new Date("2026-12-16T02:00:00Z"), tz: "Asia/Manila", userId: "me" });
    expect(v.open.map((t) => t.task_id)).toEqual(["a"]);
    expect(v.openTotal).toBe(1);
    expect(v.repeating.map((t) => t.task_id)).toEqual(["b"]);
    expect(v.total).toBe(2);
  });
});

describe("Dec 24: the due day of a repeating task", () => {
  it("dueDayText: today, tomorrow, a date, the year outside today's", () => {
    expect(dueDayText("2026-12-24", "2026-12-24")).toBe("today, Thu 24 Dec");
    expect(dueDayText("2026-12-25", "2026-12-24")).toBe("tomorrow, Fri 25 Dec");
    expect(dueDayText("2026-12-28", "2026-12-24")).toBe("Mon 28 Dec");
    expect(dueDayText("2027-01-01", "2026-12-31")).toBe("tomorrow, Fri 1 Jan 2027");
    expect(dueDayText("2026-12-28")).toBe("Mon 28 Dec");
  });

  it("copyDue: a copy's due_date (23:59 local) in Recent Tasks", () => {
    const now = new Date("2026-12-24T03:00:00Z"); // 11:00 Manila
    const tz = "Asia/Manila";
    expect(copyDue(null, now, tz)).toBeNull();
    expect(copyDue("not a date", now, tz)).toBeNull();
    expect(copyDue("2026-12-24T15:59:00Z", now, tz)).toEqual({ text: "Due today, Thu 24 Dec", late: false });
    expect(copyDue("2026-12-25T15:59:00Z", now, tz)).toEqual({ text: "Due tomorrow, Fri 25 Dec", late: false });
    expect(copyDue("2026-12-28T15:59:00Z", now, tz)).toEqual({ text: "Due Mon 28 Dec", late: false });
    expect(copyDue("2026-12-23T15:59:00Z", now, tz)).toEqual({ text: "Was due Wed 23 Dec", late: true });
  });

  it("localDate is the zone's calendar day", () => {
    expect(localDate(new Date("2026-12-24T17:00:00Z"), "Asia/Manila")).toBe("2026-12-25");
    expect(localDate(new Date("2026-12-24T17:00:00Z"), "UTC")).toBe("2026-12-24");
  });
});
