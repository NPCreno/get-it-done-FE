import { descriptionStart } from "./descriptionMark";
import type { CommentFilter, ProjectRole } from "@/app/contracts/enums";
import type { CommentPerson, CommentSummary, TaskActivity, TaskComment } from "@/app/contracts/responses";
import { plural, textParts } from "./commentLine";
import { parseRule } from "./repeatRule";
import { repeatDayLabel, repeatSentence } from "./repeatText";
import { clockTime, dayOffset, localParts } from "./whenLabel";

/** FEAT-29: the words and the order of a task's comments and history. Pure; dates are in the user's zone (or `tz`). */

export const COMMENT_COPY = {
  panel: "Task comments",
  panelPersonal: "Task notes",
  all: "All",
  commentsOnly: "Comments only",
  show: "Show",
  openTask: "Open task",
  close: "Close comments",
  back: "Back",
  hint: "Enter to send · Shift+Enter new line · @ to mention",
  hintPersonal: "Enter to save · Shift+Enter new line",
  send: "Send",
  save: "Save",
  emptyTitle: "No comments yet",
  emptyPersonalTitle: "No notes yet",
  emptyPersonal: "Write down anything you want to remember about this task.",
  notSent: "Not sent",
  sending: "Sending…",
  tryAgain: "Try again",
  deleted: "Comment deleted",
  noteDeleted: "Note deleted",
  deleteFailed: "Couldn't delete the comment",
  restoreFailed: "Couldn't bring the comment back",
  editFailed: "Couldn't save the change",
  copied: "Link copied",
  copyFailed: "Couldn't copy the link",
  gone: "Couldn't open those comments",
  goneBody: "The task may have been deleted, or you no longer have access to it.",
  commentGone: "That comment was deleted",
  private: "Private before sharing",
  editedNow: "· edited",
  before: "Before the edit",
} as const;

export const COMMENT_TIMING = { readMs: 2_000, flashMs: 3_000, undoMs: 8_000 } as const;
/** The counter shows from here. */
export const COMMENT_COUNT_FROM = 1_800;

/** The rows after I opened a task's comments: nothing new there, on every copy of a repeating task. */
export function applyRead<T extends CommentRow>(list: readonly T[] | undefined, taskId: string, templateId: string | null): T[] | undefined {
  if (!Array.isArray(list)) return list as T[] | undefined;
  let changed = false;
  const next = list.map((t: T) => {
    const mine = t.task_id === taskId || (templateId !== null && (t.template_id ?? t.repeat?.template_id ?? null) === templateId);
    if (!mine || !t.comments?.unread) return t;
    changed = true;
    return { ...t, comments: { ...t.comments, unread: 0 } };
  });
  return changed ? next : (list as T[]);
}

export interface CommentRow {
  task_id: string;
  template_id?: string | null;
  repeat?: { template_id: string } | null;
  comments?: CommentSummary | null;
}

// ------------------------------------------------------------------ who

const listed = (names: readonly string[]): string =>
  names.length < 2 ? names.join("") : names.length > 4 ? `${names.slice(0, 3).join(", ")} and ${names.length - 3} more` : `${names.slice(0, -1).join(", ")} and ${names[names.length - 1]}`;

export const othersOf = (people: readonly CommentPerson[], me: string) => people.filter((p) => p.user_id !== me);

/** "Launch · shared with Ana and Sam", "Home · only you", "Only you" without a project. */
export function whereText(projectTitle: string | null, people: readonly CommentPerson[], me: string): string {
  const others = othersOf(people, me).map((p) => p.username);
  if (!others.length) return projectTitle ? `${projectTitle} · only you` : "Only you";
  return `${projectTitle ?? "Project"} · shared with ${listed(others)}`;
}

/** "Ask a question or post an update here. Type @ to bring in Ana or Sam." */
export function emptyText(people: readonly CommentPerson[], me: string): string {
  const names = othersOf(people, me).map((p) => p.username);
  const who = names.length > 2 ? `${names.slice(0, 2).join(", ")} or anyone else here` : names.join(" or ");
  return `Ask a question or post an update here. Type @ to bring in ${who}.`;
}

export const roleText = (role: ProjectRole): string => (role === "owner" ? "Owner" : "Member");

// ------------------------------------------------------------------ days and times

const WEEKDAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

const monthDay = (at: string | Date, now: Date, tz?: string) => {
  const p = localParts(new Date(at), tz);
  return `${MONTHS[p.month - 1]} ${p.day}${p.year === localParts(now, tz).year ? "" : `, ${p.year}`}`;
};

/** The separator between days: "Today", "Yesterday", "Tuesday" (the last 6 days), "Tue, Jan 5". */
export function dayHeading(at: string | Date, now: Date, tz?: string): string {
  const off = dayOffset(at, now, tz);
  if (off >= 0) return "Today";
  if (off === -1) return "Yesterday";
  const day = WEEKDAYS[localParts(new Date(at), tz).weekday];
  return off >= -6 ? day : `${day.slice(0, 3)}, ${monthDay(at, now, tz)}`;
}

/** At the end of a history line: "9:12" today, "Mon" this past week, "Jan 5". */
export function activityTime(at: string | Date, now: Date, tz?: string): string {
  const off = dayOffset(at, now, tz);
  if (off >= 0) return clockTime(at, tz);
  return off >= -6 ? WEEKDAYS[localParts(new Date(at), tz).weekday].slice(0, 3) : monthDay(at, now, tz);
}

/** "Fri, Jan 8" for a due date; "no date". */
const dueWord = (v: unknown, now: Date, tz?: string): string => {
  if (typeof v !== "string" || Number.isNaN(Date.parse(v))) return "no date";
  return `${WEEKDAYS[localParts(new Date(v), tz).weekday].slice(0, 3)}, ${monthDay(v, now, tz)}`;
};

/** "Dec 31 only", on a comment about one day of a repeating task. */
export function dayOnlyText(date: string | null): string {
  return date ? `${repeatDayLabel(date).split(", ").slice(1).join(", ")} only` : "This day only";
}

// ------------------------------------------------------------------ history lines

/** A piece of a sentence; `strong` pieces are the values that changed. */
export interface Words {
  text: string;
  strong?: boolean;
}

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null;
const str = (v: unknown): string | null => (typeof v === "string" && v ? v : null);

/** "another project" when it is one I can't see. */
const projectName = (v: unknown): string => (isObj(v) ? (str(v.title) ?? "another project") : "No project");

function ruleText(v: unknown, today: string): string | null {
  const rule = str(v) ? parseRule(v) : null;
  if (!rule) return null;
  const s = repeatSentence(rule, today);
  return s[0].toLowerCase() + s.slice(1);
}

/** "Sam moved due date to Fri, Jan 8", in pieces; null for a kind this page doesn't know. */
export function activityWords(a: TaskActivity, me: string, now: Date, tz?: string): Words[] | null {
  const mine = a.user_id !== null && a.user_id === me;
  const who = mine ? "You" : (a.username ?? "Someone");
  const say = (text: string): Words[] => [{ text: who, strong: true }, { text: ` ${text}` }];
  const to = (text: string, value: string): Words[] => [...say(`${text} `), { text: value, strong: true }];
  switch (a.kind) {
    case "created":
      return say("created this");
    case "title":
      return str(a.from) ? [...to("renamed this from", `“${str(a.from)}”`)] : say("renamed this");
    case "priority":
      return to("set priority to", str(a.to) ?? "none");
    case "due":
      if (a.to == null) return say("removed the due date");
      return to(a.from == null ? "set due date to" : "moved due date to", dueWord(a.to, now, tz));
    case "dates": {
      // FEAT-33: {start, due}, or null without a due date.
      if (!isObj(a.to)) return say("removed the dates");
      const [start, due] = [str(a.to.start), str(a.to.due)];
      if (!due) return say("changed the dates");
      if (!start) return to("removed the start day; due", dueWord(due, now, tz));
      return to("set this for", `${dueWord(start, now, tz)} – ${dueWord(due, now, tz)}`);
    }
    case "assignee": {
      if (!isObj(a.to)) return say("left this to nobody");
      if (a.to.user_id === a.user_id) return say("took this on");
      return to("assigned this to", a.to.user_id === me ? "you" : (str(a.to.username) ?? "someone"));
    }
    case "project":
      return isObj(a.to) ? to("moved this to", projectName(a.to)) : say(`took this out of ${projectName(a.from)}`);
    case "status":
      return say(a.to === "Complete" ? "completed this" : "reopened this");
    case "repeat": {
      const p = localParts(now, tz);
      const today = `${p.year}-${String(p.month).padStart(2, "0")}-${String(p.day).padStart(2, "0")}`;
      if (a.to == null) return say("stopped the repeat");
      const words = ruleText(a.to, today);
      return words ? to(a.from == null ? "set this to repeat" : "changed the repeat to", words) : say("changed the repeat");
    }
    case "description":
      return say("edited the description");
    case "check": {
      // FEAT-30: the line as it was ticked, without its Markdown.
      const line = isObj(a.to) ? descriptionStart(str(a.to.text) ?? "") : "";
      return to(isObj(a.to) && a.to.checked === true ? "checked" : "unchecked", line || "a line");
    }
    case "commentDeleted":
      return say("deleted a comment");
    case "commentRemoved":
      return say("removed a comment");
    default:
      return null;
  }
}

// ------------------------------------------------------------------ the timeline

export type Entry =
  | { type: "day"; key: string; label: string }
  | { type: "changes"; key: string; count: number }
  | { type: "new"; key: string; count: number }
  | { type: "activity"; key: string; item: TaskActivity; words: Words[] }
  | { type: "comment"; key: string; item: TaskComment };

export interface TimelineInput {
  comments: readonly TaskComment[];
  activity: readonly TaskActivity[];
  /** Comments not loaded yet: history older than the first loaded one waits for them. */
  earlier: number;
  filter: CommentFilter;
  /** "N earlier changes" opened. */
  expanded: boolean;
  /** The first comment that was new when the panel opened, and how many were. */
  firstNew: string | null;
  newCount: number;
  me: string;
  now: Date;
  tz?: string;
}

/** History older than the first comment is one line from this many on. */
const COLLAPSE_FROM = 2;

/** Comments and history in one order, with day lines and the "2 new" line. */
export function timeline(p: TimelineInput): Entry[] {
  const first = p.comments[0];
  const at = (x: { created_at: string | Date }) => new Date(x.created_at).getTime();
  const firstAt = first ? at(first) : Infinity;
  const acts =
    p.filter === "comments"
      ? []
      : p.activity.flatMap((item) => {
          const words = activityWords(item, p.me, p.now, p.tz);
          return words ? [{ item, words, at: at(item) }] : [];
        });
  const older = first ? acts.filter((a) => a.at < firstAt) : [];
  // With comments still to load, lines older than the first loaded one belong between those.
  const hideOlder = p.earlier > 0;
  const collapse = !hideOlder && older.length >= COLLAPSE_FROM;
  const shown = hideOlder || (collapse && !p.expanded) ? acts.filter((a) => a.at >= firstAt) : acts;

  const rows = [
    ...shown.map((a) => ({ at: a.at, order: 0, entry: { type: "activity", key: `a:${a.item.id}`, item: a.item, words: a.words } as Entry })),
    ...p.comments.map((c, i) => ({ at: at(c), order: 1 + i, entry: { type: "comment", key: `c:${c.id}`, item: c } as Entry })),
  ].sort((a, b) => a.at - b.at || a.order - b.order);

  const out: Entry[] = [];
  if (collapse) out.push({ type: "changes", key: "changes", count: older.length });
  let day: string | null = null;
  for (const r of rows) {
    const label = dayHeading(new Date(r.at), p.now, p.tz);
    if (label !== day) {
      out.push({ type: "day", key: `d:${label}`, label });
      day = label;
    }
    if (r.entry.type === "comment" && r.entry.item.id === p.firstNew) out.push({ type: "new", key: "new", count: p.newCount });
    out.push(r.entry);
  }
  return out;
}

export const changesText = (n: number) => plural(n, "earlier change");

// ------------------------------------------------------------------ writing one

/** What is being typed after an "@" at the caret: its start and the letters so far; null when there is none. */
export function mentionQuery(text: string, caret: number): { start: number; q: string } | null {
  const m = /(^|[\s(])@([^\s@]{0,40})$/.exec(text.slice(0, caret));
  return m ? { start: caret - m[2].length - 1, q: m[2] } : null;
}

export const matchPeople = (people: readonly CommentPerson[], q: string): CommentPerson[] => {
  const s = q.toLowerCase();
  const starts = people.filter((p) => p.username.toLowerCase().startsWith(s));
  return [...starts, ...people.filter((p) => !starts.includes(p) && p.username.toLowerCase().includes(s))];
};

/** Puts "@Sam " in place of what was typed. */
export function insertMention(text: string, caret: number, start: number, username: string): { text: string; caret: number } {
  const before = `${text.slice(0, start)}@${username} `;
  return { text: before + text.slice(caret).replace(/^ /, ""), caret: before.length };
}

/** Backspace right after a mention removes all of it; null when the caret isn't there. */
export function backspaceMention(text: string, caret: number, people: readonly CommentPerson[]): { text: string; caret: number } | null {
  const head = text.slice(0, caret);
  const hit = people
    .map((p) => `@${p.username}`)
    .filter((m) => head.toLowerCase().endsWith(m.toLowerCase()))
    .filter((m) => caret === m.length || !/\w/.test(head[caret - m.length - 1]))
    .sort((a, b) => b.length - a.length)[0];
  if (!hit) return null;
  const at = caret - hit.length;
  return { text: text.slice(0, at) + text.slice(caret), caret: at };
}

/** The ids of the people a text names, in the order of `people`. */
export function mentionedIds(text: string, people: readonly CommentPerson[]): string[] {
  const all = people.map((p) => ({ user_id: p.user_id, username: p.username }));
  const named = new Set<string>();
  for (const p of textParts(text, all, "")) if (p.kind === "mention") named.add(p.text.slice(1).toLowerCase());
  return all.filter((p) => named.has(p.username.toLowerCase())).map((p) => p.user_id);
}

/** A link to one comment; it opens the panel there for anyone who can see the task. */
export function commentHref(projectId: string | null, taskId: string, commentId: string): string {
  const base = projectId ? `/projects/${encodeURIComponent(projectId)}` : "/dashboard";
  return `${base}?${new URLSearchParams({ task: taskId, comment: commentId })}`;
}
