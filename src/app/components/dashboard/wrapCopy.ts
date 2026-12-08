/**
 * RD-5 (board 19 "Wrap up the day", plan 57b §2): every string the dialog and the evening prompt draw, word for
 * word, and the pure rules that pick one. Pinned by `dashboard/__tests__/wrapCopy.test.ts`.
 */

export const WRAP_COPY = {
  /** "That's a *wrap*.": the emphasised word is in `--acc-t` (italic in Field notes). */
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
} as const;

/** The plain title, for the dialog's accessible name. */
export const WRAP_TITLE_TEXT = `${WRAP_COPY.title.lead}${WRAP_COPY.title.em}${WRAP_COPY.title.tail}`;

/** The big number's tail: "of 6 done today". */
export function ofDoneToday(planned: number): string {
  return `of ${planned} done today`;
}

/** The streak bar: "10 days in a row." (+ " Your longest streak yet."), "Day 1 of a new streak.", or nothing. */
export function streakLine(count: number, isLongest: boolean): string | null {
  if (count <= 0) return null;
  if (count === 1) return "Day 1 of a new streak.";
  return `${count} days in a row.${isLongest ? " Your longest streak yet." : ""}`;
}

const WEEKDAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"] as const;
const MONTHS = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
] as const;

/**
 * A local "YYYY-MM-DD" as "Wednesday 25 November" (board 19's date line; the CSS sets it in capitals). The date is
 * already local, so the weekday comes from the calendar date itself, in no zone.
 */
export function longDateLabel(date: string): string {
  const [y, m, d] = date.split("-").map(Number);
  const weekday = new Date(Date.UTC(y, m - 1, d)).getUTCDay();
  return `${WEEKDAYS[weekday]} ${d} ${MONTHS[m - 1]}`;
}
