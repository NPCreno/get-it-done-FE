import type { ProjectStatus } from "@/app/contracts/enums";
import type { ProjectOverviewRow } from "@/app/contracts/responses";
import { finishedLabel, whenLabel, type WhenLabel } from "@/lib/whenLabel";

/**
 * R3 copy and pure rules for boards 08 and 09 (plan 55-R3b). Word for word from the boards where they draw it;
 * the undrawn states are listed in the report as proposed copy.
 */

const WORDS = ["zero", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten"] as const;

/** One to ten as words, 11 and up as digits. `capital` starts a sentence. */
export function numberWord(n: number, capital = false): string {
  const w = n >= 0 && n <= 10 ? WORDS[n] : String(n);
  return capital ? w.charAt(0).toUpperCase() + w.slice(1) : w;
}

/**
 * Board 08's subtitle: "Six on the go. Two finished this month." The second sentence goes when nothing finished
 * this month; with nothing active it starts "Nothing on the go right now."
 */
export function projectsSubtitle(counts: { active: number; finishedThisMonth: number }): string {
  const first = counts.active > 0 ? `${numberWord(counts.active, true)} on the go.` : "Nothing on the go right now.";
  if (counts.finishedThisMonth <= 0) return first;
  return `${first} ${numberWord(counts.finishedThisMonth, true)} finished this month.`;
}

/** "45 min", "1 h", "9 h 10 min", "0 min". */
export function focusText(minutes: number): string {
  const m = Math.max(0, Math.round(minutes));
  const h = Math.floor(m / 60);
  const rest = m % 60;
  if (h === 0) return `${rest} min`;
  if (rest === 0) return `${h} h`;
  return `${h} h ${rest} min`;
}

/** The week line's first part after the bold number: "tasks done this week" / "task done this week". */
export function tasksDoneRest(n: number): string {
  return n === 1 ? "task done this week" : "tasks done this week";
}

/** round(done / total × 100), 0 for an empty project. */
export function percentDone(done: number, total: number): number {
  if (!(total > 0)) return 0;
  return Math.max(0, Math.min(100, Math.round((done / total) * 100)));
}

export type ProjectTab = ProjectStatus;

export const PROJECT_TABS: readonly ProjectTab[] = ["active", "finished", "archived"];

/** The projects page as a list (rows), as boards (FEAT-15b, columns of cards) or as a table of tasks (FEAT-27). */
export type ProjectsLayout = "list" | "boards" | "table";

/** `?view=` → the layout; anything else (or nothing) is the list. */
export function layoutFromParam(value: string | null | undefined): ProjectsLayout {
  return value === "boards" || value === "table" ? value : "list";
}

/** `?tab=` → the tab; anything else (or nothing) is Active. */
export function tabFromParam(value: string | null | undefined): ProjectTab {
  return value === "finished" || value === "archived" ? value : "active";
}

/** The URL for a tab: Active is the bare `/projects`. `from`: the project "This project" goes back to (the table). */
export function projectsHref(tab: ProjectTab, view: ProjectsLayout = "list", from?: string | null): string {
  const params = new URLSearchParams();
  if (tab !== "active") params.set("tab", tab);
  if (view !== "list") params.set("view", view);
  if (view === "table" && from) params.set("from", from);
  const qs = params.toString();
  return qs ? `/projects?${qs}` : "/projects";
}

/** "Active · 6", "Finished · 2", "Archived" (no count, as drawn). */
export function tabLabels(counts: { active: number; finished: number }): Record<ProjectTab, string> {
  return { active: `Active · ${counts.active}`, finished: `Finished · ${counts.finished}`, archived: "Archived" };
}

/** The visually hidden h2 over the list. */
export const LIST_HEADINGS: Record<ProjectTab, string> = {
  active: "Active projects",
  finished: "Finished projects",
  archived: "Archived projects",
};

/** Board 02's projects empty state (the kit gallery draws it with this copy). */
export const EMPTY_COPY = {
  title: "No projects yet",
  body: "A project is a name and a short list. Start with something you're already in the middle of, like a move or a course.",
  action: "New project",
} as const;

/** Undrawn: a tab with no rows while other tabs have some (proposed copy, listed in the report). */
export const EMPTY_TAB_COPY: Record<ProjectTab, string> = {
  active: "Nothing on the go right now.",
  finished: "Nothing finished yet. Finished projects show up here.",
  archived: "Nothing archived.",
};

export const SHARED_SUBTITLE = "Work on these projects' tasks and chat with their members.";

export interface RowMeta {
  /** "Next: …", "All tasks done", "No tasks yet", "Finished Thu", "Archived"; with "Shared by @x ·" first. */
  lead: string;
  /** The due label of the next task, when there is one. */
  when: WhenLabel | null;
  /** The bar's value (a finished project's bar is full). */
  pct: number;
}

/** A list row's meta line and bar (board 08; the Finished and Archived rows are not drawn). */
export function rowMeta(row: ProjectOverviewRow, now: Date = new Date(), tz?: string): RowMeta {
  const shared = row.owner_username ? `Shared by @${row.owner_username} · ` : "";
  const pct = percentDone(row.done, row.total);
  if (row.status === "finished") return { lead: `${shared}${finishedLabel(row.finishedAt, now, tz)}`, when: null, pct: 100 };
  if (row.status === "archived") return { lead: `${shared}Archived`, when: null, pct };
  if (row.total === 0) return { lead: `${shared}No tasks yet`, when: null, pct };
  if (!row.nextTask) return { lead: `${shared}All tasks done`, when: null, pct };
  return { lead: `${shared}Next: ${row.nextTask.title}`, when: whenLabel(row.nextTask.due_date, now, tz), pct };
}

export function rowsForTab<T extends { status: ProjectStatus }>(rows: readonly T[], tab: ProjectTab): T[] {
  return rows.filter((r) => r.status === tab);
}
