import type { CreateTaskDraft } from "@/app/contracts/mappers";
import type { ProjectStatus } from "@/app/contracts/enums";
import type { ITask } from "@/app/interface/ITask";

/** R3 board 09 (plan 55-R3b §2): the project page's pure rules. */

/** The not-available state: a 404 (missing, deleted, or not mine) never says which. */
export const NOT_AVAILABLE = {
  title: "This project isn't available.",
  body: "It may have been deleted, or you're no longer a member.",
  back: "Back to projects",
} as const;

/** Undrawn: the Up next card with no open task (proposed copy). */
export const NOTHING_LEFT = "Nothing left to do here. Add the next small step above.";

/** How many done tasks show before "Show {n} more". */
export const DONE_PREVIEW = 3;

const time = (v: string | null | undefined): number | null => {
  if (!v) return null;
  const t = Date.parse(v);
  return Number.isNaN(t) ? null : t;
};

/** Up next: due date ascending (so overdue first), no date last, then the oldest first. */
export function sortOpen<T extends Pick<ITask, "due_date" | "createdAt">>(tasks: readonly T[]): T[] {
  return [...tasks].sort((a, b) => {
    const da = time(a.due_date);
    const db = time(b.due_date);
    if (da !== db) {
      if (da === null) return 1;
      if (db === null) return -1;
      return da - db;
    }
    return (time(a.createdAt) ?? 0) - (time(b.createdAt) ?? 0);
  });
}

/** Done: newest completion first (a row without `completedAt` falls back to its last update). */
export function sortDone<T extends Pick<ITask, "updatedAt"> & { completedAt?: string | null }>(tasks: readonly T[]): T[] {
  const at = (t: T) => time(t.completedAt) ?? time(t.updatedAt) ?? 0;
  return [...tasks].sort((a, b) => at(b) - at(a));
}

/**
 * Open and done tasks. A task just ticked in Up next stays there for `DONE_SETTLE_MS` (`holdOpen`), so the done
 * moment's burst and strike play before it moves to Done.
 */
export function splitTasks<
  T extends Pick<ITask, "task_id" | "status" | "due_date" | "createdAt" | "updatedAt"> & { completedAt?: string | null },
>(tasks: readonly T[], holdOpen: ReadonlySet<string> = new Set()): { open: T[]; done: T[] } {
  const isOpen = (t: T) => t.status !== "Complete" || holdOpen.has(t.task_id);
  return {
    open: sortOpen(tasks.filter(isOpen)),
    done: sortDone(tasks.filter((t) => !isOpen(t))),
  };
}

/** The burst ends at 440 ms and the strike fades in 200 ms (R1 done moment); then the row moves. */
export const DONE_SETTLE_MS = 700;

/** The done list: three, then everything once expanded; the toggle row's words. */
export function doneView<T>(done: readonly T[], expanded: boolean): { shown: T[]; toggle: string | null } {
  if (done.length <= DONE_PREVIEW) return { shown: [...done], toggle: null };
  if (expanded) return { shown: [...done], toggle: "Show fewer" };
  return { shown: done.slice(0, DONE_PREVIEW), toggle: `Show ${done.length - DONE_PREVIEW} more` };
}

/** The quick-add form's request: the title only, Medium, Pending, not recurring, in this project. */
export function quickAddDraft(projectId: string, title: string): CreateTaskDraft | null {
  const t = title.trim();
  if (!t) return null;
  return { project_id: projectId, title: t, priority: "Medium", status: "Pending", isRecurring: false };
}

/** "1 session", "3 sessions" (board 09 draws "1 of 2 sessions"; there is no estimate, so the count only). */
export function sessionsText(n: number): string {
  return n === 1 ? "1 session" : `${n} sessions`;
}

/** The status actions the owner's menu offers for each status. */
export function statusActions(status: ProjectStatus): { label: string; to: ProjectStatus }[] {
  switch (status) {
    case "active":
      return [
        { label: "Mark as finished", to: "finished" },
        { label: "Archive", to: "archived" },
      ];
    case "finished":
      return [
        { label: "Mark as active", to: "active" },
        { label: "Archive", to: "archived" },
      ];
    case "archived":
      return [{ label: "Unarchive", to: "active" }];
  }
}

/** The toast after a status change; finishing and archiving can be undone. */
export function statusToast(to: ProjectStatus): { title: string; undo: boolean } {
  if (to === "finished") return { title: "Marked as finished.", undo: true };
  if (to === "archived") return { title: "Archived.", undo: true };
  return { title: "Back to active.", undo: false };
}

/** Up to five avatars, then "+n". */
export function membersPreview<T>(people: readonly T[], max = 5): { shown: T[]; more: number } {
  return { shown: people.slice(0, max), more: Math.max(0, people.length - max) };
}
