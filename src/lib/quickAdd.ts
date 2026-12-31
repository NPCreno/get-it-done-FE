import { TAGS_PER_TASK, TAG_NAME_MAX } from "@/app/contracts/enums";
import type { CreateTaskDraft } from "@/app/contracts/mappers";
import { tagKey } from "@/lib/tags";

/**
 * FEAT-24 quick add ("C · Pop-up + preview"), the pure part: reads a typed line ("pay bill tomorrow 5pm !high
 * #launch") into a task, on the device and in the device's zone. English only. Nothing here touches React, so every
 * rule is tested. The raw line is never sent, only what was understood.
 */

export interface Span {
  start: number;
  end: number;
}

/** One thing the preview can undo: the date (with its time), the priority, the project or a tag (FEAT-26). */
export type PartKind = "date" | "priority" | "project" | "tag";
export type QuickPriority = "Low" | "Medium" | "High";

export interface QuickProject {
  project_id: string;
  title: string;
  /** Open tasks, for the suggestions ("12 tasks"); undefined while unknown. */
  open?: number;
}

export interface Clock {
  hours: number;
  minutes: number;
}

export interface QuickPart extends Span {
  kind: PartKind;
  /** Which tag. */
  tag?: string;
}

/** A tag to pick with +; `isNew` when it is only in this line so far. */
export interface QuickTag {
  name: string;
  isNew?: boolean;
}

export interface Parsed {
  /** The words left over. */
  title: string;
  /** The day (local midnight) and, when one was typed, the time. */
  due: { day: Date; time: Clock | null; /** The day wasn't typed (Today's default, or a time alone). */ implied: boolean } | null;
  priority: QuickPriority | null;
  /** The project named with #; null means the page's own. */
  project: QuickProject | null;
  /** The tags named with +, in typed order. */
  tags: { name: string; isNew: boolean }[];
  /** What was understood, in typed order (the dotted underlines). */
  parts: QuickPart[];
  /** "5 PM already passed today, so it's tomorrow." */
  note: string | null;
}

export interface ParseOptions {
  now: Date;
  /** Projects # can name; leave out where # means nothing (a board column). */
  projects?: readonly QuickProject[];
  /** A project picked from the suggestions wins over another one with the same title. */
  pickedProjectId?: string | null;
  /** My tags. Leave out where + means nothing (a backend without tags). */
  tags?: readonly QuickTag[];
  /** Words given back to the title: never read again. */
  kept?: readonly Span[];
  /** Added from Today: no date means today. */
  defaultToday?: boolean;
}

export const TITLE_MIN = 2;
export const TITLE_MAX = 100;
export const LINE_MAX = 300;

// ------------------------------------------------------------------ words

const WEEKDAY_NAMES = ["sun(?:day)?", "mon(?:day)?", "tue(?:s|sday)?", "wed(?:nesday)?", "thu(?:r|rs|rsday)?", "fri(?:day)?", "sat(?:urday)?"];
const MONTH_NAMES = [
  "jan(?:uary)?", "feb(?:ruary)?", "mar(?:ch)?", "apr(?:il)?", "may", "june?",
  "july?", "aug(?:ust)?", "sept?(?:ember)?", "oct(?:ober)?", "nov(?:ember)?", "dec(?:ember)?",
];
const WEEKDAY = `(?:${WEEKDAY_NAMES.join("|")})`;
const MONTH = `(?:${MONTH_NAMES.join("|")})`;
const indexIn = (names: string[], word: string) => names.findIndex((n) => new RegExp(`^(?:${n})$`, "i").test(word));

/** A word starts after the line's start, a space or an opening bracket, and ends before a space or punctuation. */
const HEAD = "(?<=^|[\\s(\\[])";
const TAIL = "(?=$|[\\s)\\],.;:!?])";
const word = (body: string) => new RegExp(`${HEAD}(?:${body})${TAIL}`, "gi");

const LEAD = "(?:(?:on|by|this)\\s+)?";
const COUNT: Record<string, number> = { a: 1, an: 1, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7 };

const RE = {
  near: word(`(?:by\\s+)?(today|tonight|tomorrow|tmrw|tmr)`),
  weekday: word(`(?:(?:on|by)\\s+)?(?:(next|this)\\s+)?(${WEEKDAY})`),
  monthDay: word(`${LEAD}(${MONTH})\\.?\\s+(\\d{1,2})(?:st|nd|rd|th)?(?:,?\\s+(20\\d{2}))?`),
  dayMonth: word(`${LEAD}(\\d{1,2})(?:st|nd|rd|th)?\\s+(?:of\\s+)?(${MONTH})(?:,?\\s+(20\\d{2}))?`),
  slash: word(`${LEAD}(\\d{1,2})/(\\d{1,2})(?:/(\\d{2}|20\\d{2}))?`),
  inSome: word(`in\\s+(\\d{1,3}|${Object.keys(COUNT).join("|")})\\s+(day|week|month)s?`),
  clock12: word(`(?:(?:at|by)\\s+)?(\\d{1,2})(?::(\\d{2}))?\\s?([ap])\\.?m\\.?`),
  clock24: word(`(?:(?:at|by)\\s+)?(\\d{1,2}):(\\d{2})`),
  noon: word(`(?:(?:at|by)\\s+)?noon`),
  atHour: word(`at\\s+(\\d{1,2})`),
  priority: word(`!(high|medium|med|low|h|m|l)`),
  quoted: /"[^"]*"|“[^”]*”/g,
};

// ------------------------------------------------------------------ dates

const at = (d: Date, add = 0) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + add);

function realDate(year: number, month: number, day: number): Date | null {
  const d = new Date(year, month, day);
  return d.getFullYear() === year && d.getMonth() === month && d.getDate() === day ? d : null;
}

/** That day and month: this year, or next year when it has passed. */
function yearlyDate(month: number, day: number, year: number | null, today: Date): Date | null {
  if (year !== null) return realDate(year, month, day);
  // Feb 29 may need a few years.
  for (let y = today.getFullYear(); y < today.getFullYear() + 9; y++) {
    const d = realDate(y, month, day);
    if (d && d >= today) return d;
  }
  return null;
}

function addMonths(d: Date, n: number): Date {
  const last = new Date(d.getFullYear(), d.getMonth() + n + 1, 0).getDate();
  return new Date(d.getFullYear(), d.getMonth() + n, Math.min(d.getDate(), last));
}

interface DateToken extends Span {
  day: Date;
  /** "friday" typed on a Friday: next week's once the typed time has passed. */
  weeklyToday?: boolean;
  tonight?: boolean;
}

interface TimeToken extends Span {
  /** Hours as typed; `loose` ones ("at 5", "5:30") still need a morning or evening. */
  hours: number;
  minutes: number;
  loose: boolean;
}

const overlaps = (a: Span, b: Span) => a.start < b.end && b.start < a.end;

function dateTokens(text: string, today: Date, free: (s: Span) => boolean): DateToken[] {
  const out: DateToken[] = [];
  const add = (m: RegExpMatchArray, day: Date | null, extra: Partial<DateToken> = {}) => {
    const span = { start: m.index!, end: m.index! + m[0].length };
    if (day && free(span) && !out.some((o) => overlaps(o, span))) out.push({ ...span, day, ...extra });
  };
  for (const m of text.matchAll(RE.monthDay)) add(m, yearlyDate(indexIn(MONTH_NAMES, m[1]), Number(m[2]), m[3] ? Number(m[3]) : null, today));
  for (const m of text.matchAll(RE.dayMonth)) add(m, yearlyDate(indexIn(MONTH_NAMES, m[2]), Number(m[1]), m[3] ? Number(m[3]) : null, today));
  for (const m of text.matchAll(RE.slash))
    add(m, yearlyDate(Number(m[1]) - 1, Number(m[2]), m[3] ? Number(m[3].length === 2 ? `20${m[3]}` : m[3]) : null, today));
  for (const m of text.matchAll(RE.inSome)) {
    const n = COUNT[m[1].toLowerCase()] ?? Number(m[1]);
    const unit = m[2].toLowerCase();
    add(m, unit === "month" ? addMonths(today, n) : at(today, unit === "week" ? n * 7 : n));
  }
  for (const m of text.matchAll(RE.near)) {
    const w = m[1].toLowerCase();
    add(m, w === "today" || w === "tonight" ? today : at(today, 1), w === "tonight" ? { tonight: true } : {});
  }
  for (const m of text.matchAll(RE.weekday)) {
    const wanted = indexIn(WEEKDAY_NAMES, m[2]);
    if (m[1]?.toLowerCase() === "next") {
      // That day of next week; weeks start on Monday, as the app's calendars do.
      const monday = at(today, 7 - ((today.getDay() + 6) % 7));
      add(m, at(monday, (wanted + 6) % 7));
    } else {
      const ahead = (wanted - today.getDay() + 7) % 7;
      add(m, at(today, ahead), ahead === 0 ? { weeklyToday: true } : {});
    }
  }
  return out;
}

function timeTokens(text: string, free: (s: Span) => boolean): TimeToken[] {
  const out: TimeToken[] = [];
  const add = (m: RegExpMatchArray, hours: number, minutes: number, loose: boolean) => {
    const span = { start: m.index!, end: m.index! + m[0].length };
    if (hours > 23 || minutes > 59 || !free(span) || out.some((o) => overlaps(o, span))) return;
    out.push({ ...span, hours, minutes, loose });
  };
  for (const m of text.matchAll(RE.clock12)) {
    const h = Number(m[1]);
    if (h >= 1 && h <= 12) add(m, (h % 12) + (m[3].toLowerCase() === "p" ? 12 : 0), Number(m[2] ?? 0), false);
  }
  for (const m of text.matchAll(RE.clock24)) add(m, Number(m[1]), Number(m[2]), !m[1].startsWith("0") && Number(m[1]) <= 12);
  for (const m of text.matchAll(RE.noon)) add(m, 12, 0, false);
  for (const m of text.matchAll(RE.atHour)) add(m, Number(m[1]), 0, Number(m[1]) >= 1 && Number(m[1]) <= 12);
  return out;
}

/** "at 5" is the afternoon, "at 9" the morning; with "tonight" every hour is the evening. */
function settleHour(t: TimeToken, tonight: boolean): Clock {
  const pm = t.loose && t.hours < 12 && (t.hours <= 7 || tonight);
  return { hours: pm ? t.hours + 12 : t.hours, minutes: t.minutes };
}

const lastOf = <T extends Span>(list: readonly T[]): T | null => list.reduce<T | null>((a, b) => (!a || b.start > a.start ? b : a), null);

/** The last #project in the line: the longest title that matches there, so "#Launch party" beats "#Launch". */
function projectToken(text: string, o: ParseOptions, free: (s: Span) => boolean): (Span & { project: QuickProject }) | null {
  if (!o.projects?.length) return null;
  const lower = text.toLowerCase();
  const byLength = [...o.projects]
    .filter((p) => p.title.trim())
    .sort((a, b) => b.title.length - a.title.length || Number(b.project_id === o.pickedProjectId) - Number(a.project_id === o.pickedProjectId));
  const found: (Span & { project: QuickProject })[] = [];
  for (const m of text.matchAll(/(?<=^|[\s(\[])#/g)) {
    const start = m.index!;
    const project = byLength.find((p) => {
      const t = p.title.trim().toLowerCase();
      const next = text[start + 1 + t.length];
      return lower.startsWith(t, start + 1) && (next === undefined || /[\s)\],.;:!?]/.test(next));
    });
    const span = { start, end: start + 1 + (project?.title.trim().length ?? 0) };
    if (project && free(span)) found.push({ ...span, project });
  }
  return lastOf(found);
}

const TAG_WORD = new RegExp(`^\\p{L}[\\p{L}\\p{M}\\p{N}_-]{0,${TAG_NAME_MAX - 1}}(?=$|[\\s)\\],.;:!?])`, "u");

/**
 * Every +tag in the line: the longest of my tags that matches there ("+deep work"), else the word as a new one, which
 * has to start with a letter ("+1" and "+5pm" stay words). Past the most a task can have, the rest stay in the title.
 */
function tagTokens(text: string, o: ParseOptions, free: (s: Span) => boolean): (Span & { name: string; isNew: boolean })[] {
  if (!o.tags) return [];
  const lower = text.toLowerCase();
  const byLength = [...o.tags].sort((a, b) => b.name.length - a.name.length);
  const out: (Span & { name: string; isNew: boolean })[] = [];
  const names = new Set<string>();
  for (const m of text.matchAll(/(?<=^|[\s(\[])\+/g)) {
    const start = m.index!;
    const known = byLength.find((t) => {
      const next = text[start + 1 + t.name.length];
      return lower.startsWith(t.name.toLowerCase(), start + 1) && (next === undefined || /[\s)\],.;:!?]/.test(next));
    });
    const name = known?.name ?? TAG_WORD.exec(text.slice(start + 1))?.[0];
    if (!name) continue;
    const span = { start, end: start + 1 + name.length };
    if (!free(span) || (names.size >= TAGS_PER_TASK && !names.has(tagKey(name)))) continue;
    names.add(tagKey(name));
    out.push({ ...span, name, isNew: known ? known.isNew === true : true });
  }
  return out;
}

const PRIORITIES: Record<string, QuickPriority> = { h: "High", m: "Medium", l: "Low" };

export function parseQuickAdd(text: string, o: ParseOptions): Parsed {
  const today = at(o.now);
  const blocked: Span[] = [
    ...(o.kept ?? []),
    ...[...text.matchAll(RE.quoted)].map((m) => ({ start: m.index!, end: m.index! + m[0].length })),
  ];
  const free = (s: Span) => !blocked.some((b) => overlaps(b, s));

  const project = projectToken(text, o, free);
  if (project) blocked.push(project);
  const tags = tagTokens(text, o, free);
  blocked.push(...tags);
  const priorityMatch = lastOf(
    [...text.matchAll(RE.priority)]
      .map((m) => ({ start: m.index!, end: m.index! + m[0].length, value: PRIORITIES[m[1][0].toLowerCase()] }))
      .filter(free)
  );
  const dates = dateTokens(text, today, free);
  const date = lastOf(dates);
  const clock = lastOf(timeTokens(text, (s) => free(s) && !dates.some((d) => overlaps(d, s))));

  let time = clock ? settleHour(clock, date?.tonight === true) : null;
  let day = date?.day ?? null;
  let note: string | null = null;
  let implied = false;
  const passed = (t: Clock) => t.hours * 60 + t.minutes <= o.now.getHours() * 60 + o.now.getMinutes();
  if (date?.tonight && !time) {
    const evening = { hours: 20, minutes: 0 };
    if (!passed(evening)) time = evening;
  }
  if (date?.weeklyToday && time && passed(time)) day = at(today, 7);
  if (!date && time) {
    implied = true;
    day = passed(time) ? at(today, 1) : today;
    if (passed(time)) note = `${clockText(time)} already passed today, so it’s tomorrow.`;
  }
  if (!day && o.defaultToday) {
    day = today;
    implied = true;
  }

  const parts: QuickPart[] = [
    ...(date ? [{ kind: "date" as const, start: date.start, end: date.end }] : []),
    ...(clock ? [{ kind: "date" as const, start: clock.start, end: clock.end }] : []),
    ...(priorityMatch ? [{ kind: "priority" as const, start: priorityMatch.start, end: priorityMatch.end }] : []),
    ...(project ? [{ kind: "project" as const, start: project.start, end: project.end }] : []),
    ...tags.map((t) => ({ kind: "tag" as const, start: t.start, end: t.end, tag: t.name })),
  ].sort((a, b) => a.start - b.start);

  return {
    title: leftOver(text, parts),
    due: day ? { day, time, implied } : null,
    priority: priorityMatch?.value ?? null,
    project: project?.project ?? null,
    tags: tags.filter((t, i) => tags.findIndex((x) => tagKey(x.name) === tagKey(t.name)) === i).map(({ name, isNew }) => ({ name, isNew })),
    parts,
    note,
  };
}

function leftOver(text: string, parts: readonly Span[]): string {
  let out = "";
  let from = 0;
  for (const p of parts) {
    out += text.slice(from, p.start);
    from = p.end;
  }
  out = (out + text.slice(from)).replace(/\s+/g, " ").trim();
  // "pay bill tomorrow, 5pm" leaves a comma behind.
  return parts.length ? out.replace(/\s+([,.;:!?])/g, "$1").replace(/^[,;:\s]+|[,;:\s]+$/g, "") : out;
}

/** The words of one part, as typed ("tomorrow 5pm"). */
export function partWords(text: string, parts: readonly (Span & { kind?: PartKind })[], kind: PartKind): string {
  return parts.filter((p) => p.kind === kind).map((p) => text.slice(p.start, p.end)).join(" ");
}

/** Moves the kept words along as the line is edited; one that was itself edited is read again. */
export function shiftSpans<T extends Span>(prev: string, next: string, spans: readonly T[]): T[] {
  if (!spans.length || prev === next) return [...spans];
  const max = Math.min(prev.length, next.length);
  let head = 0;
  while (head < max && prev[head] === next[head]) head++;
  let tail = 0;
  while (tail < max - head && prev[prev.length - 1 - tail] === next[next.length - 1 - tail]) tail++;
  const delta = next.length - prev.length;
  return spans.flatMap((s) => {
    if (s.end <= head) return [s];
    if (s.start >= prev.length - tail) return [{ ...s, start: s.start + delta, end: s.end + delta }];
    return [];
  });
}

// ------------------------------------------------------------ # suggestions

export interface ProjectQuery extends Span {
  query: string;
}

const starts = (title: string, q: string) => title.trim().toLowerCase().startsWith(q.toLowerCase());

/** The "#he" being typed at the caret, or null. Past a space it stays open only while a title still fits. */
export function projectQueryAt(text: string, caret: number, projects: readonly QuickProject[], kept: readonly Span[] = []): ProjectQuery | null {
  const m = /(?:^|[\s(\[])#([^#\n]{0,60})$/.exec(text.slice(0, caret));
  if (!m) return null;
  const query = m[1];
  const start = caret - query.length - 1;
  if (kept.some((k) => overlaps(k, { start, end: caret }))) return null;
  if (/\s/.test(query) && !projects.some((p) => starts(p.title, query))) return null;
  return { start, end: caret, query };
}

/** The "+err" being typed at the caret, or null. Past a space it stays open only while a tag still fits. */
export function tagQueryAt(text: string, caret: number, tags: readonly QuickTag[], kept: readonly Span[] = []): ProjectQuery | null {
  const m = /(?:^|[\s(\[])\+([^+#\n]{0,30})$/.exec(text.slice(0, caret));
  if (!m) return null;
  const query = m[1];
  const start = caret - query.length - 1;
  if (kept.some((k) => overlaps(k, { start, end: caret }))) return null;
  if (/\s/.test(query) && !tags.some((t) => starts(t.name, query))) return null;
  return { start, end: caret, query };
}

/** Titles that start with it first, then a later word, then anywhere; the page's order within each. */
export function matchProjects(query: string, projects: readonly QuickProject[], limit = 5): QuickProject[] {
  const q = query.trim().toLowerCase();
  const rank = (p: QuickProject) => {
    const t = p.title.trim().toLowerCase();
    if (!t) return 9;
    if (t.startsWith(q)) return 0;
    if (t.includes(` ${q}`)) return 1;
    return t.includes(q) ? 2 : 9;
  };
  return projects
    .map((p) => ({ p, r: rank(p) }))
    .filter((x) => x.r < 9)
    .sort((a, b) => a.r - b.r)
    .slice(0, limit)
    .map((x) => x.p);
}

/** The name "Create" would give a new project; null when it exists already or is too short or long. */
export function newProjectName(query: string, projects: readonly QuickProject[]): string | null {
  const name = query.trim();
  if (name.length < TITLE_MIN || name.length > TITLE_MAX) return null;
  return projects.some((p) => p.title.trim().toLowerCase() === name.toLowerCase()) ? null : name;
}

/** The line with the "#he" at the caret replaced by the picked project, and where the caret goes. */
export function applyProject(text: string, q: Span, title: string, sign: "#" | "+" = "#"): { text: string; caret: number } {
  const after = text.slice(q.end).replace(/^\s+/, "");
  const head = `${text.slice(0, q.start)}${sign}${title.trim()} `;
  return { text: head + after, caret: head.length };
}

// ------------------------------------------------------------------- words

const DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"] as const;
const DAYS_LONG = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"] as const;
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"] as const;
const MONTHS_LONG = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
] as const;
const pad = (n: number) => String(n).padStart(2, "0");
const daysFrom = (now: Date, day: Date) => Math.round((Date.UTC(day.getFullYear(), day.getMonth(), day.getDate()) - Date.UTC(now.getFullYear(), now.getMonth(), now.getDate())) / 86_400_000);

/** "5 PM", "5:30 PM". */
export function clockText(t: Clock): string {
  return `${t.hours % 12 || 12}${t.minutes ? `:${pad(t.minutes)}` : ""} ${t.hours < 12 ? "AM" : "PM"}`;
}

/** The preview's date: "Fri, Jan 1 · 5:00 PM"; a day nobody typed says "Today" or "Tomorrow". */
export function duePreview(due: NonNullable<Parsed["due"]>, now: Date): string {
  const { day, time, implied } = due;
  const off = daysFrom(now, day);
  const year = day.getFullYear() === now.getFullYear() || (off >= 0 && off < 180) ? "" : `, ${day.getFullYear()}`;
  const dayText = implied && off === 0 ? "Today" : implied && off === 1 ? "Tomorrow" : `${DAYS[day.getDay()]}, ${MONTHS[day.getMonth()]} ${day.getDate()}${year}`;
  return time ? `${dayText} · ${time.hours % 12 || 12}:${pad(time.minutes)} ${time.hours < 12 ? "AM" : "PM"}` : dayText;
}

/** The toast's date: "Today", "Fri 5 PM", "Jan 15". */
export function dueShort(due: NonNullable<Parsed["due"]>, now: Date): string {
  const off = daysFrom(now, due.day);
  const day = off === 0 ? "Today" : off > 0 && off < 7 ? DAYS[due.day.getDay()] : `${MONTHS[due.day.getMonth()]} ${due.day.getDate()}`;
  return due.time ? `${day} ${clockText(due.time)}` : day;
}

/** "Tags errand, and new tag groceries." */
export function tagsSpoken(tags: Parsed["tags"]): string {
  const known = tags.filter((t) => !t.isNew).map((t) => t.name);
  const fresh = tags.filter((t) => t.isNew).map((t) => t.name);
  const say = (names: string[], one: string) => (names.length ? `${one}${names.length > 1 ? "s" : ""} ${names.join(", ")}` : "");
  if (!known.length) return fresh.length ? `${say(fresh, "New tag")}.` : "";
  return fresh.length ? `Tags ${known.join(", ")}, and ${say(fresh, "new tag")}.` : `${say(known, "Tag")}.`;
}

/** What a screen reader hears once typing stops. */
export function previewSpoken(p: Parsed, projectTitle: string | null, now: Date): string {
  if (!p.title && !p.parts.length) return "";
  const said = [p.title ? `Title ${p.title}.` : "No title yet."];
  if (p.due) {
    const { day, time } = p.due;
    const year = day.getFullYear() === now.getFullYear() ? "" : `, ${day.getFullYear()}`;
    said.push(`Due ${DAYS_LONG[day.getDay()]}, ${MONTHS_LONG[day.getMonth()]} ${day.getDate()}${year}${time ? `, ${clockText(time)}` : ""}.`);
  }
  if (p.priority) said.push(`Priority ${p.priority.toLowerCase()}.`);
  if (projectTitle) said.push(`Project ${projectTitle}.`);
  if (p.tags.length) said.push(tagsSpoken(p.tags));
  if (p.note) said.push(p.note);
  return said.join(" ");
}

export const PART_NAME: Record<PartKind, string> = { date: "Date", priority: "Priority", project: "Project", tag: "Tag" };

export const QUICK_COPY = {
  label: "Quick add",
  placeholder: "Add a task… e.g. pay bill tomorrow 5pm",
  try: "pay bill tomorrow 5pm !high",
  keys: "Enter add · Shift+Enter add & keep open · Esc close",
  details: "Add details",
  back: "Back to quick add",
  noProject: "Inbox",
  noDate: "No date",
  offline: "You’re offline. It will be added when you’re back.",
  failed: "Couldn’t add it. Your text is still here.",
  next: "Ready for the next one · tap outside to close",
  withDescription: "Your description is kept with it.",
  projectFailed: "Couldn’t create the project. Try again.",
  tooShort: `Give it a title of at least ${TITLE_MIN} letters.`,
  tooLong: `Keep the title to ${TITLE_MAX} characters or fewer.`,
} as const;

export function titleProblem(title: string): string | null {
  if (title.length < TITLE_MIN) return QUICK_COPY.tooShort;
  return title.length > TITLE_MAX ? QUICK_COPY.tooLong : null;
}

/** "Added “pay bill” · Fri 5 PM" */
export function addedText(title: string, due: Parsed["due"], now: Date): string {
  const t = title.length > 40 ? `${title.slice(0, 39).trimEnd()}…` : title;
  return `Added “${t}”${due ? ` · ${dueShort(due, now)}` : ""}`;
}

/** The toasts once the tasks written offline are sent. */
export const flushedText = (n: number) => `Added ${n} ${n === 1 ? "task" : "tasks"} you wrote offline.`;
export const refusedText = (titles: readonly string[]) =>
  titles.length === 1 ? `Couldn’t add “${titles[0]}”, which you wrote offline.` : `Couldn’t add ${titles.length} tasks you wrote offline.`;

// -------------------------------------------------------------- the request

/**
 * The due instant. A day without a time is due by the end of that day (23:59 local): at midnight it would count as
 * overdue from the first minute.
 */
export function dueIso(due: Parsed["due"]): string | undefined {
  if (!due) return undefined;
  const { day, time } = due;
  const t = time ?? { hours: 23, minutes: 59 };
  return new Date(day.getFullYear(), day.getMonth(), day.getDate(), t.hours, t.minutes).toISOString();
}

/** What is sent: title, due, priority (Medium when none was typed) and project. Null without a usable title. */
export function quickDraft(p: Pick<Parsed, "title" | "due" | "priority"> & Partial<Pick<Parsed, "tags">>, o: { projectId?: string | null; description?: string } = {}): CreateTaskDraft | null {
  if (titleProblem(p.title)) return null;
  const due_date = dueIso(p.due);
  return {
    ...(o.projectId ? { project_id: o.projectId } : {}),
    title: p.title,
    priority: p.priority ?? "Medium",
    status: "Pending",
    isRecurring: false,
    ...(due_date ? { due_date } : {}),
    ...(o.description?.trim() ? { description: o.description } : {}),
    ...(p.tags?.length ? { tags: p.tags.map((t) => t.name) } : {}),
  };
}

/** "Back to quick add" after the full form was changed: a line that reads back to the same values. */
export function buildLine(v: { title: string; due_date: string | null; priority: string; projectTitle: string | null; tags?: readonly string[] }): { text: string; kept: Span[] } {
  const title = v.title.trim();
  let text = title;
  if (v.due_date) {
    const d = new Date(v.due_date);
    const endOfDay = d.getHours() === 23 && d.getMinutes() === 59;
    text += ` ${MONTHS[d.getMonth()].toLowerCase()} ${d.getDate()} ${d.getFullYear()}`;
    if (!endOfDay) text += ` ${d.getHours() % 12 || 12}${d.getMinutes() ? `:${pad(d.getMinutes())}` : ""}${d.getHours() < 12 ? "am" : "pm"}`;
  }
  if (v.priority) text += ` !${v.priority.toLowerCase()}`;
  if (v.projectTitle) text += ` #${v.projectTitle}`;
  for (const t of v.tags ?? []) text += ` +${t}`;
  return { text: text.trim(), kept: title ? [{ start: 0, end: title.length }] : [] };
}

// -------------------------------------------------------- where it's opened

export type QuickPlace = { kind: "today" } | { kind: "project"; projectId: string } | { kind: "other" };

/** From Today: due today. From a project: that project. Anywhere else: no project, no date. */
export function placeOf(pathname: string): QuickPlace {
  if (pathname === "/dashboard") return { kind: "today" };
  const m = /^\/projects\/([^/]+)\/?$/.exec(pathname);
  if (!m) return { kind: "other" };
  try {
    return { kind: "project", projectId: decodeURIComponent(m[1]) };
  } catch {
    return { kind: "other" };
  }
}

interface KeyLike {
  key: string;
  metaKey: boolean;
  ctrlKey: boolean;
  altKey: boolean;
  repeat: boolean;
  defaultPrevented: boolean;
  target: EventTarget | null;
}

/** N on its own, outside a text field. */
export function isQuickAddKey(e: KeyLike): boolean {
  if (e.key.toLowerCase() !== "n" || e.metaKey || e.ctrlKey || e.altKey || e.repeat || e.defaultPrevented) return false;
  const el = e.target as { tagName?: string; isContentEditable?: boolean } | null;
  return !el?.isContentEditable && !/^(INPUT|TEXTAREA|SELECT)$/i.test(el?.tagName ?? "");
}

/** How long a closed pop-up keeps what was typed. */
export const DRAFT_MS = 10 * 60_000;

export function draftAge(ms: number): string {
  const min = Math.floor(ms / 60_000);
  return min < 1 ? "Draft from just now" : `Draft from ${min} min ago`;
}
