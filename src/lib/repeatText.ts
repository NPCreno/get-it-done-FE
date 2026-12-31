import { isCalendarDate, mondayFirst, repeatDates, weekdayOfDate, type RepeatRule } from "./repeatRule";

/**
 * FEAT-25: the words for a repeat rule: the sentence, the badges on task rows, the preview dates and their notes.
 * Dates are local `YYYY-MM-DD`; nothing here reads the clock.
 */

const SHORT_DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
export const DAY_NAMES = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
const SHORT_MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
export const MONTH_NAMES = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
];
export const NTH_NAMES: Record<number, string> = { 1: "first", 2: "second", 3: "third", 4: "fourth", [-1]: "last" };
const NTH_SHORT: Record<number, string> = { 1: "1st", 2: "2nd", 3: "3rd", 4: "4th", [-1]: "last" };

export function ordinal(n: number): string {
  const tens = n % 100;
  if (tens >= 11 && tens <= 13) return `${n}th`;
  return `${n}${{ 1: "st", 2: "nd", 3: "rd" }[n % 10] ?? "th"}`;
}

const monthOf = (date: string) => Number(date.slice(5, 7));
const dayOf = (date: string) => Number(date.slice(8, 10));

/** "Mar 30", and "Mar 30, 2028" with the year. */
const monthDay = (date: string, year = false) =>
  `${SHORT_MONTHS[monthOf(date) - 1]} ${dayOf(date)}${year ? `, ${date.slice(0, 4)}` : ""}`;

/** "Fri, Jan 29", and "Wed, Mar 3, 2027" with the year. */
export const repeatDayLabel = (date: string, year = false) => `${SHORT_DAYS[weekdayOfDate(date)]}, ${monthDay(date, year)}`;

const listed = (words: readonly string[]) =>
  words.length < 2 ? words.join("") : `${words.slice(0, -1).join(", ")} and ${words[words.length - 1]}`;

const isWeekdays = (days: readonly number[]) => mondayFirst(days).join() === "1,2,3,4,5";

/** "on Mon and Thu", "on the 15th", "on the last Friday", "on March 3"; "" for a daily rule. */
function onText(r: RepeatRule): string {
  switch (r.freq) {
    case "day":
      return "";
    case "week":
      return ` on ${listed(mondayFirst(r.weekdays).map((d) => SHORT_DAYS[d]))}`;
    case "month":
      if (r.on === "last") return " on the last day";
      if (r.on === "day") return ` on the ${ordinal(r.day)}`;
      return ` on the ${NTH_NAMES[r.nth]} ${DAY_NAMES[r.weekday]}`;
    case "year":
      return ` on ${MONTH_NAMES[r.month - 1]} ${r.day}`;
  }
}

/** "6 times", "1 time". */
export const timesText = (n: number) => `${n} ${n === 1 ? "time" : "times"}`;

/** Dates a year or more after `today` carry their year. */
const farAway = (date: string, today: string) => date >= `${Number(today.slice(0, 4)) + 1}${today.slice(4)}`;

/** "Every 2 weeks on Mon and Thu, until Mar 30". */
export function repeatSentence(r: RepeatRule, today: string): string {
  const every = r.interval === 1 ? `Every ${r.freq}` : `Every ${r.interval} ${r.freq}s`;
  const what = r.freq === "week" && r.interval === 1 && isWeekdays(r.weekdays) ? "Every weekday, Mon to Fri" : every + onText(r);
  if (r.end.kind === "until") return `${what}, until ${monthDay(r.end.date, farAway(r.end.date, today))}`;
  if (r.end.kind === "count") return `${what}, ${timesText(r.end.count)}`;
  return what;
}

const FREQ_WORD = { day: "Daily", week: "Weekly", month: "Monthly", year: "Yearly" } as const;
const FREQ_SHORT = { day: "days", week: "wks", month: "mo", year: "yrs" } as const;

/** The badge on a row: "Weekly · Fri"; `short` is for a narrow board column: "2 wks · Mon, Thu". */
export function ruleBadge(r: RepeatRule): { long: string; short: string } {
  const long = r.interval === 1 ? FREQ_WORD[r.freq] : `Every ${r.interval} ${r.freq}s`;
  const short = r.interval === 1 ? long : `${r.interval} ${FREQ_SHORT[r.freq]}`;
  const times = r.end.kind === "count" ? timesText(r.end.count) : "";
  let detail = "";
  if (r.freq === "day") detail = times;
  else if (r.freq === "week") {
    if (r.interval === 1 && isWeekdays(r.weekdays)) {
      const text = times ? `Weekdays · ${times}` : "Weekdays";
      return { long: text, short: text };
    }
    detail = mondayFirst(r.weekdays).map((d) => SHORT_DAYS[d]).join(", ");
  } else if (r.freq === "year") detail = `${SHORT_MONTHS[r.month - 1]} ${r.day}`;
  else if (r.on === "last") detail = "last day";
  else if (r.on === "day") detail = ordinal(r.day);
  else detail = `${NTH_SHORT[r.nth]} ${SHORT_DAYS[r.weekday]}`;
  const tail = detail ? ` · ${detail}` : "";
  return { long: long + tail, short: short + tail };
}

export interface PreviewDate {
  date: string;
  /** "Fri, Jan 29". */
  label: string;
  /** "last day", "no 29th": why this date isn't the one picked. */
  tag: string | null;
}

/** The next few dates, as the summary shows them. */
export function previewDates(r: RepeatRule, start: string, today: string, used = 0, limit = 3): PreviewDate[] {
  return repeatDates(r, start, { limit, used }).map((date) => {
    const moved = (r.freq === "year" || (r.freq === "month" && r.on === "day")) && dayOf(date) !== r.day;
    return {
      date,
      label: repeatDayLabel(date, r.freq === "year" || farAway(date, today)),
      tag: moved ? (r.freq === "year" ? "no 29th" : "last day") : null,
    };
  });
}

/** What happens in the months or years without the picked day; null when every one has it. */
export function shortMonthNote(r: RepeatRule): string | null {
  if (r.freq === "month" && r.on === "day" && r.day > 28) return "Months with fewer days use their last day.";
  if (r.freq === "year" && r.month === 2 && r.day === 29) return "In years without Feb 29 it uses Feb 28.";
  return null;
}

/** A due date the rule doesn't fall on: it starts on the next day it does. */
export function dueNote(due: string | null, first: string | undefined, today: string): string | null {
  if (!due || !first || !isCalendarDate(due) || first === due) return null;
  return `Due date is ${repeatDayLabel(due)}, which isn’t a repeat day, so it starts on ${repeatDayLabel(first, farAway(first, today))}.`;
}
