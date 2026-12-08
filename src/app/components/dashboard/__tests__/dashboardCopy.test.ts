import { describe, expect, it } from "vitest";
import {
  DASH_COPY,
  dayCellLabel,
  milestoneNote,
  monthTitle,
  ofPlannedText,
  streakProgressPct,
  streakProgressText,
  streakTitle,
  subtitleFor,
} from "../dashboardCopy";
import { trendPaths } from "../trendPath";
import { donutSegments } from "../donut";

describe("R6 board 18 copy, word for word", () => {
  it("pins every drawn string", () => {
    expect(DASH_COPY).toMatchObject({
      title: "Today",
      stats: { all: "All tasks", todo: "To do", projects: "All projects", complete: "Complete" },
      wins: {
        heading: "Today's wins",
        soFar: "so far",
        listLabel: "Finished today",
        wrapUp: "Wrap up the day",
        firstWin:
          "Your first win is one small task away. Add something you'd do anyway today, like a reply or a quick errand, and tick it off.",
        addFirst: "Add your first task",
      },
      recent: {
        heading: "Recent Tasks",
        sub: "Your most recent activities and tasks",
        newTask: "New Task",
        emptyTitle: "Nothing due right now",
        emptyBody: "No tasks are overdue or due in the next 24 hours.",
      },
      trend: {
        heading: "Task Completion Trend",
        sub: "Showing task completion vs creation for the week",
        completed: "Completed:",
        range: "Last 7 days",
      },
      distribution: { heading: "Task Distribution", sub: "Completed tasks by project", centre: "Completed tasks", empty: "No data yet" },
      streak: { heading: "Productivity Streak", longest: "Longest yet", emptyTitle: "Start your streak today!", emptyBody: "Complete a task to begin" },
      month: {
        previous: "Previous month",
        next: "Next month",
        less: "Less",
        more: "More",
        tasksDone: "tasks done",
        activeDays: "active days",
        bestDay: "best day",
        review: "See your month in review",
      },
    });
    expect(DASH_COPY.month.weekdays).toEqual(["S", "M", "T", "W", "T", "F", "S"]);
  });

  it("subtitle: 0, 1 and 4 done", () => {
    expect(subtitleFor(0)).toBe("Fresh start. Pick one small thing.");
    expect(subtitleFor(1)).toBe("You got 1 thing done today. Nice going.");
    expect(subtitleFor(4)).toBe("You got 4 things done today. Nice going.");
  });

  it('"N of M done" and the milestone note (with and without longest)', () => {
    expect(ofPlannedText(6)).toBe("of 6 done");
    expect(milestoneNote(5, true)).toEqual({ lead: "New: 5-day streak.", tail: " Your longest yet." });
    expect(milestoneNote(3, false)).toEqual({ lead: "New: 3-day streak.", tail: "" });
  });

  it("streak headline and progress (1, 2, null)", () => {
    expect(streakTitle(5)).toBe("5-Day Streak!");
    expect(streakProgressText(6, 7)).toBe("1 more day to reach 7");
    expect(streakProgressText(5, 7)).toBe("2 more days to reach 7");
    expect(streakProgressText(5, null)).toBeNull();
    expect(streakProgressPct(5, 7)).toBe(71); // the board's 71 %
    expect(streakProgressPct(5, null)).toBe(0);
  });

  it("month title: current, earlier this year, an earlier year", () => {
    expect(monthTitle("2026-11", "2026-11")).toBe("November so far");
    expect(monthTitle("2026-10", "2026-11")).toBe("October");
    expect(monthTitle("2025-12", "2026-01")).toBe("December 2025");
  });

  it('a day cell says "4 Dec: 4 done"', () => {
    expect(dayCellLabel("2026-12-04", 4)).toBe("4 Dec: 4 done");
    expect(dayCellLabel("2026-11-01", 0)).toBe("1 Nov: 0 done");
  });
});

describe("board 18 drawings", () => {
  it("the trend uses the board's 11 px per task, and fits a busy week in 100 px", () => {
    expect(trendPaths([5, 9, 3, 1, 1, 0, 4]).line).toBe("M0 65 L50 21 L100 87 L150 109 L200 109 L250 120 L300 76");
    expect(trendPaths([0, 20]).line).toBe("M0 120 L300 20");
    expect(trendPaths([]).line).toBe("M0 120 L300 120");
  });

  it("donut segments share the circle in order, from 12 o'clock", () => {
    const c = 2 * Math.PI * 60;
    const segs = donutSegments([1, 0, 3], 60);
    expect(segs).toHaveLength(2);
    expect(segs[0]).toEqual({ dasharray: `${+(c / 4).toFixed(2)} ${+c.toFixed(2)}`, dashoffset: 0 });
    expect(segs[1].dashoffset).toBeCloseTo(-c / 4, 1);
    expect(donutSegments([0, 0], 60)).toEqual([]);
  });
});
