import type { SortDir, SortField, TaskPriority } from "@/app/contracts/enums";
import type { ListSort } from "@/app/contracts/responses";

/**
 * FEAT-23 sorting a task list ("View menu + drag on the go"): the pure rules. A sort is private to its user and
 * saved per list. Starred tasks stay pinned; the sort holds inside each group. Nothing here touches the network.
 */

export interface SortRow {
  task_id: string;
  title: string;
  priority: string;
  due_date: string | null;
  createdAt: string;
}

export const TODAY_LIST = "today";
export const EVERYWHERE_LIST = "starred-everywhere";
export const upNextList = (projectId: string) => `project:${projectId}:up-next`;

export const FIELDS: readonly { field: SortField; label: string; hint?: string }[] = [
  { field: "due", label: "Due date", hint: "No date goes last" },
  { field: "priority", label: "Priority" },
  { field: "title", label: "Title" },
  { field: "newest", label: "Newest" },
  { field: "manual", label: "Manual", hint: "Drag to set" },
];

/** Each field's two orders, the usual one first. Manual has none. */
export const DIRS: Record<SortField, readonly { dir: SortDir; label: string }[]> = {
  due: [
    { dir: "asc", label: "Soonest first" },
    { dir: "desc", label: "Latest first" },
  ],
  priority: [
    { dir: "desc", label: "High first" },
    { dir: "asc", label: "Low first" },
  ],
  title: [
    { dir: "asc", label: "A to Z" },
    { dir: "desc", label: "Z to A" },
  ],
  newest: [
    { dir: "desc", label: "Newest first" },
    { dir: "asc", label: "Oldest first" },
  ],
  manual: [],
};

export const defaultDir = (field: SortField): SortDir => DIRS[field][0]?.dir ?? "asc";

export const SORT_MOTION = { slideMs: 150, fadeMs: 160, longPressMs: 350 } as const;

export const SORT_COPY = {
  sortedBy: "Sorted by",
  view: "View",
  done: "Done",
  cancel: "Cancel",
  sortBy: "Sort by",
  order: "Order",
  manualNote: "Your own order. Drag a task, or use Reorder tasks.",
  reorder: "Reorder tasks…",
  savedHere: "Saved for this list only.",
  manualNow: "Sorted by Manual now",
  undo: "Undo",
  retry: "Retry",
  orderFailed: "Couldn't save the new order.",
  sortFailed: "Couldn't save that sort.",
  pinnedEdge: "Star or unstar to move between groups",
  projectEdge: "Tasks stay with their project",
  noDue: "No due date",
  noDueLast: "No due date · last",
  moveUp: "Move up",
  moveDown: "Move down",
  moveTop: "Move to top of group",
  starredGroup: "Starred",
  restGroup: "Everything else",
  reorderNote: "Done saves and switches to Manual. Cancel puts everything back.",
  empty: "Nothing here yet. Your sort is saved and will apply when you add tasks.",
} as const;

const fieldLabel = (f: SortField) => FIELDS.find((x) => x.field === f)?.label ?? "";
const lowerFirst = (s: string) => s.charAt(0).toLowerCase() + s.slice(1);

/** "Due date · soonest first", "Title · A to Z", "Manual". */
export function sortSummary(s: Pick<ListSort, "field" | "dir">): string {
  const dir = DIRS[s.field].find((d) => d.dir === s.dir)?.label;
  if (!dir) return fieldLabel(s.field);
  return `${fieldLabel(s.field)} · ${s.field === "title" ? dir : lowerFirst(dir)}`;
}

export const viewLabel = (s: Pick<ListSort, "field" | "dir">) => `View options, sorted by ${sortSummary(s)}`;
export const reorderTitle = (list: string) => `Reorder ${list}`;
export const pickedUpText = (title: string, position: number, of: number) => `Picked up ${title}, position ${position} of ${of}`;
export const movedText = (position: number) => `Moved to position ${position}`;

/** What a list shows until its user picks a sort. */
export const defaultSort = (list: string): ListSort => ({ list, field: "due", dir: "asc", order: [] });

const time = (v: string | null | undefined): number | null => {
  if (!v) return null;
  const t = Date.parse(v);
  return Number.isNaN(t) ? null : t;
};

const RANK: Record<TaskPriority, number> = { Low: 0, Medium: 1, High: 2 };
const rankOf = (p: string) => RANK[p as TaskPriority] ?? -1;
const byTitle = new Intl.Collator(undefined, { sensitivity: "base", numeric: true });

const newestFirst = (a: SortRow, b: SortRow) => (time(b.createdAt) ?? 0) - (time(a.createdAt) ?? 0);

/** Undated last in both directions. */
function byDue(a: SortRow, b: SortRow, sign: 1 | -1): number {
  const da = time(a.due_date);
  const db = time(b.due_date);
  if (da === null || db === null) return da === db ? 0 : da === null ? 1 : -1;
  return sign * (da - db);
}

/**
 * The rows in the list's sort. Without a saved sort they are by due date, soonest first, and ties keep the list's own
 * order, so nothing moves until the user picks. The sort is stable.
 */
export function sortTasks<T extends SortRow>(rows: readonly T[], saved: ListSort | null): T[] {
  const s = saved ?? defaultSort("");
  const sign = s.dir === "asc" ? 1 : -1;
  const out = [...rows];
  switch (s.field) {
    case "due":
      return out.sort((a, b) => byDue(a, b, sign) || (saved && !a.due_date && !b.due_date ? newestFirst(a, b) : 0));
    case "priority":
      return out.sort((a, b) => sign * (rankOf(a.priority) - rankOf(b.priority)) || byDue(a, b, 1) || byTitle.compare(a.title, b.title));
    case "title":
      return out.sort((a, b) => sign * byTitle.compare(a.title, b.title));
    case "newest":
      return out.sort((a, b) => -sign * newestFirst(a, b));
    case "manual": {
      const at = new Map(s.order.map((id, i) => [id, i]));
      // A task the order doesn't know is new to the list: on top, the newest first.
      return out.sort((a, b) => {
        const ia = at.get(a.task_id);
        const ib = at.get(b.task_id);
        if (ia === undefined || ib === undefined) return ia === ib ? newestFirst(a, b) : ia === undefined ? -1 : 1;
        return ia - ib;
      });
    }
  }
}

/** The label above a group's undated tasks when it is sorted by due date: null when there are none. */
export function undatedLabel(rows: readonly Pick<SortRow, "due_date">[], field: SortField): string | null {
  if (field !== "due" || rows.length === 0) return null;
  const undated = rows.filter((r) => time(r.due_date) === null).length;
  if (!undated) return null;
  return undated === rows.length ? SORT_COPY.noDue : SORT_COPY.noDueLast;
}

export interface SortGroup<T> {
  key: string;
  label: string;
  rows: T[];
}

/** The list's groups in the order they show, each in the list's sort. */
export function sortGroups<T extends SortRow>(groups: readonly SortGroup<T>[], saved: ListSort | null): SortGroup<T>[] {
  return groups.map((g) => ({ ...g, rows: sortTasks(g.rows, saved) }));
}

const idsOf = (groups: readonly SortGroup<SortRow>[]) => groups.map((g) => g.rows.map((r) => r.task_id));

export interface MovedOrder {
  /** Every group's ids after the move, in the order they show. */
  ids: string[];
  /** The task's new place in its group, from 1. */
  position: number;
}

/** One task to `index` inside its own group. Null when it isn't there or nothing changes. */
export function moveInGroup(groups: readonly SortGroup<SortRow>[], taskId: string, index: number): MovedOrder | null {
  const all = idsOf(groups);
  const group = all.find((g) => g.includes(taskId));
  if (!group) return null;
  const from = group.indexOf(taskId);
  const to = Math.max(0, Math.min(index, group.length - 1));
  if (from === to) return null;
  group.splice(from, 1);
  group.splice(to, 0, taskId);
  return { ids: all.flat(), position: to + 1 };
}

export interface Place {
  /** From 0. */
  index: number;
  of: number;
  group: string;
}

/** Every task's place in its group. */
export function placesOf(groups: readonly SortGroup<SortRow>[]): Map<string, Place> {
  const out = new Map<string, Place>();
  for (const g of groups) g.rows.forEach((r, index) => out.set(r.task_id, { index, of: g.rows.length, group: g.key }));
  return out;
}

/** Where a drag over `overId` lands, or "edge" when that task is in another group. Null: nowhere new. */
export function dropPlace(places: ReadonlyMap<string, Place>, taskId: string, overId: string | null): number | "edge" | null {
  const from = places.get(taskId);
  const over = overId ? places.get(overId) : undefined;
  if (!from || !over) return null;
  if (from.group !== over.group) return "edge";
  return from.index === over.index ? null : over.index;
}

/**
 * The list's whole manual order after `shown` was put in this order: the saved tasks that aren't on screen (finished
 * ones, another tab's) keep their place right after the task they followed.
 */
export function mergeOrder(shown: readonly string[], saved: readonly string[]): string[] {
  const on = new Set(shown);
  const after = new Map<string | null, string[]>();
  let last: string | null = null;
  for (const id of saved) {
    if (on.has(id)) last = id;
    else after.set(last, [...(after.get(last) ?? []), id]);
  }
  return [...(after.get(null) ?? []), ...shown.flatMap((id) => [id, ...(after.get(id) ?? [])])];
}

/** The cached list of sorts with one replaced or added. */
export function withSort(all: readonly ListSort[] | undefined, next: ListSort): ListSort[] {
  const rest = (all ?? []).filter((s) => s.list !== next.list);
  return [...rest, next];
}
