import type { LinkedTask, LinkSummary } from "@/app/contracts/linkRows";
import type { ITask } from "@/app/interface/ITask";

/** FEAT-32: what a task's links say, in plain words. Pure. */

export type LinkSide = "after" | "before";
type Row = Pick<ITask, "title" | "status" | "project_id"> & { links?: LinkSummary | null };

export const LINK_COPY = {
  hidden: "a task in another project",
  after: "Comes after",
  before: "Comes before",
  mustAfter: "Must come after…",
  mustBefore: "Must come before…",
  circle: "would make a circle",
  have: "already linked",
  show: "Show links",
  hide: "Hide links",
  orderAs: "Do in this order (top to bottom)",
  allAfter: "All come after…",
  allBefore: "All come before…",
  removeAll: "Remove their links",
} as const;

const READY_MS = 24 * 3_600_000;
export const titleOfLinked = (l: Pick<LinkedTask, "title">) => l.title ?? LINK_COPY.hidden;

/** What a task still waits for. */
export const waitsFor = (links: LinkSummary | null | undefined): LinkedTask[] => links?.after.filter((l) => !l.done && !l.trashed) ?? [];

/** The last task it waited for was done less than a day ago. */
export const isReady = (t: Row, now: Date): boolean =>
  t.status !== "Complete" && !!t.links?.ready_at && now.getTime() - Date.parse(t.links.ready_at) < READY_MS;

export interface LinkLine {
  kind: "waiting" | "ready" | "done" | "trash" | "next";
  /** "Up after: " */
  lead: string;
  title: string;
  /** " and 1 more · Home" */
  tail: string;
}

/** The line under a task's name, or null. It takes the last comment's place, except `next`. */
export function linkLine(t: Row, now: Date): LinkLine | null {
  const links = t.links;
  if (!links) return null;
  const waits = waitsFor(links);
  const line = (kind: LinkLine["kind"], lead: string, of: LinkedTask[], tail = ""): LinkLine => ({
    kind,
    lead,
    title: titleOfLinked(of[0]),
    tail: `${of.length > 1 ? ` and ${of.length - 1} more` : ""}${of[0].task_id && of[0].project_id !== t.project_id && of[0].project_title ? ` · ${of[0].project_title}` : ""}${tail}`,
  });
  if (t.status === "Complete") return waits.length ? line("done", "Done before ", waits) : null;
  if (waits.length) return line("waiting", "Up after: ", waits);
  const done = links.after.filter((l) => l.done && !l.trashed);
  if (isReady(t, now) && done.length) return line("ready", "Ready to start · ", done.slice(0, 1), " is done");
  const gone = links.after.filter((l) => l.trashed);
  if (gone.length && !done.length) return line("trash", "Up after: ", gone.slice(0, 1), " · in Trash");
  const next = links.before.filter((l) => !l.done && !l.trashed);
  return next.length ? line("next", "Next up: ", next) : null;
}

const tasksWord = (n: number) => `${n} ${n === 1 ? "task" : "tasks"}`;

/** On a board card. */
export function linkTag(t: Row, now: Date): { text: string; ready: boolean } | null {
  const n = t.status === "Complete" ? 0 : waitsFor(t.links).length;
  return n ? { text: `Waits for ${n}`, ready: false } : isReady(t, now) ? { text: "Ready", ready: true } : null;
}

/** "Draft launch post, Get screenshots and 2 more" */
export function namesOf(of: readonly LinkedTask[], max = 3): string {
  const names = of.slice(0, of.length > max ? max : undefined).map(titleOfLinked);
  const more = of.length - names.length;
  const last = more ? `${more} more` : names.pop();
  return names.length ? `${names.join(", ")} and ${last}` : (last ?? "");
}

/** A card's name for a screen reader, which can't see the lines. */
export function cardName(t: Row): string {
  const waits = t.status === "Complete" ? [] : waitsFor(t.links);
  return waits.length ? `${t.title}, waits for ${tasksWord(waits.length)}: ${namesOf(waits)}` : t.title;
}

/** Ticking a task that still waits. */
export function doneQuestion(waits: readonly LinkedTask[]): { title: string; body: string } {
  const names = namesOf(waits);
  return {
    title: `Still up after ${tasksWord(waits.length)}`,
    body: `${names[0].toUpperCase()}${names.slice(1)} ${waits.length === 1 ? "isn’t" : "aren’t"} done. Mark this done anyway?`,
  };
}

/** The unfinished task with the latest date that this one is due before. */
export function dueTooEarly(links: LinkSummary | null | undefined, due: string | null | undefined): LinkedTask | null {
  if (!due) return null;
  const at = Date.parse(due);
  return (
    waitsFor(links)
      .filter((l) => l.due_date && Date.parse(l.due_date) > at)
      .sort((a, b) => Date.parse(b.due_date!) - Date.parse(a.due_date!))[0] ?? null
  );
}

/** The day after the blocker, at the time the task has. */
export function dayAfter(blockerDue: string, due: string): string {
  const [day, time] = [new Date(blockerDue), new Date(due)];
  return new Date(day.getFullYear(), day.getMonth(), day.getDate() + 1, time.getHours(), time.getMinutes()).toISOString();
}

// ------------------------------------------------------------------- the graph

export interface LinkEdge {
  id: string;
  /** Comes first. */
  from: string;
  to: string;
  /** Nothing waits on it any more. */
  over: boolean;
  /** `to` is due before `from`. */
  early: boolean;
}

/** Every link between tasks I can open, once. */
export function edgesOf(tasks: Iterable<Pick<ITask, "task_id" | "status" | "due_date"> & { links?: LinkSummary | null }>): LinkEdge[] {
  const out = new Map<string, LinkEdge>();
  for (const t of tasks) {
    const done = t.status === "Complete";
    const add = (l: LinkedTask, from: string, to: string, fromDue: string | null, toDue: string | null, over: boolean) => {
      if (!l.trashed && !out.has(l.id)) out.set(l.id, { id: l.id, from, to, over, early: !over && !!fromDue && !!toDue && Date.parse(toDue) < Date.parse(fromDue) });
    };
    for (const l of t.links?.after ?? []) if (l.task_id) add(l, l.task_id, t.task_id, l.due_date, t.due_date, l.done || done);
    for (const l of t.links?.before ?? []) if (l.task_id) add(l, t.task_id, l.task_id, t.due_date, l.due_date, done || l.done);
  }
  return [...out.values()];
}

/** Everything that comes after (or before) `id`, however far. */
export function reachOf(edges: readonly Pick<LinkEdge, "from" | "to">[], id: string, side: LinkSide): Set<string> {
  const next = new Map<string, string[]>();
  for (const e of edges) {
    const [a, b] = side === "after" ? [e.from, e.to] : [e.to, e.from];
    next.set(a, [...(next.get(a) ?? []), b]);
  }
  const seen = new Set<string>();
  const todo = [id];
  for (let at = todo.pop(); at !== undefined; at = todo.pop())
    for (const n of next.get(at) ?? [])
      if (!seen.has(n)) {
        seen.add(n);
        todo.push(n);
      }
  return seen;
}

/** A task and all that leads to it or follows from it. */
export const chainOf = (edges: readonly LinkEdge[], id: string) => new Set([id, ...reachOf(edges, id, "before"), ...reachOf(edges, id, "after")]);

/** What dropping `from` on `to` ("`to` comes after") would do. */
export function dropVerdict(edges: readonly LinkEdge[], from: string, to: string): "ok" | "loop" | "have" | null {
  if (from === to) return null;
  if (edges.some((e) => e.from === from && e.to === to)) return "have";
  return reachOf(edges, to, "after").has(from) ? "loop" : "ok";
}
