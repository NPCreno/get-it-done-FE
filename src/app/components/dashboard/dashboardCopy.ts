/**
 * R6 (board 18): every string the Today page draws, word for word, and the pure rules that pick one.
 * Pinned by `dashboard/__tests__/dashboardCopy.test.ts`.
 */

export const DASH_COPY = {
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
  distribution: {
    heading: "Task Distribution",
    sub: "Completed tasks by project",
    centre: "Completed tasks",
    empty: "No data yet",
  },
  streak: {
    heading: "Productivity Streak",
    longest: "Longest yet",
    emptyTitle: "Start your streak today!",
    emptyBody: "Complete a task to begin",
  },
  month: {
    previous: "Previous month",
    next: "Next month",
    weekdays: ["S", "M", "T", "W", "T", "F", "S"],
    weekdayNames: ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"],
    less: "Less",
    more: "More",
    tasksDone: "tasks done",
    activeDays: "active days",
    bestDay: "best day",
    review: "See your month in review",
  },
} as const;

/** The header subtitle from today's done count. */
export function subtitleFor(doneCount: number): string {
  if (doneCount <= 0) return "Fresh start. Pick one small thing.";
  return `You got ${doneCount} ${doneCount === 1 ? "thing" : "things"} done today. Nice going.`;
}

/** The wins count's tail after the bold number: "of 6 done". */
export function ofPlannedText(planned: number): string {
  return `of ${planned} done`;
}

/** The one-time note (only when `newMilestoneToday`): "New: 5-day streak." plus " Your longest yet." */
export function milestoneNote(count: number, isLongest: boolean): { lead: string; tail: string } {
  return { lead: `New: ${count}-day streak.`, tail: isLongest ? " Your longest yet." : "" };
}

/** The streak card's headline. */
export function streakTitle(count: number): string {
  return `${count}-Day Streak!`;
}

/** "2 more days to reach 7" / "1 more day to reach 7"; null hides the line (no next milestone). */
export function streakProgressText(count: number, nextMilestone: number | null): string | null {
  if (nextMilestone === null || nextMilestone <= count) return null;
  const left = nextMilestone - count;
  return `${left} more ${left === 1 ? "day" : "days"} to reach ${nextMilestone}`;
}

/** The progress bar's fill (0–100) towards the next milestone. */
export function streakProgressPct(count: number, nextMilestone: number | null): number {
  if (nextMilestone === null || nextMilestone <= 0) return 0;
  return Math.max(0, Math.min(100, Math.round((count / nextMilestone) * 100)));
}

const MONTHS = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
] as const;

export const monthLabel = (month: string): string => MONTHS[Number(month.slice(5, 7)) - 1] ?? month;

/** "November so far" (the current month), "October" (earlier this year), "December 2025" (an earlier year). */
export function monthTitle(month: string, currentMonth: string): string {
  const name = monthLabel(month);
  if (month === currentMonth) return `${name} so far`;
  if (month.slice(0, 4) === currentMonth.slice(0, 4)) return name;
  return `${name} ${month.slice(0, 4)}`;
}

/** A day cell's words for screen readers: "4 Dec: 4 done". */
export function dayCellLabel(date: string, count: number): string {
  const day = Number(date.slice(8, 10));
  return `${day} ${monthLabel(date).slice(0, 3)}: ${count} done`;
}

/** The "Completed tasks by project" table caption for a month number ("11"). */
export function distributionCaption(month: string): string {
  return `Completed tasks by project in ${MONTHS[Number(month) - 1] ?? "the selected month"}`;
}
