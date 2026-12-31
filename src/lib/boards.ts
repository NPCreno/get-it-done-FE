import type {
  BoardAssigneeFilter,
  BoardDueFilter,
  BoardSort,
  BoardStatusFilter,
  TaskPriority,
  TaskStatus,
} from "@/app/contracts/enums";
import type { BoardFilterSet, BoardFilters } from "@/app/contracts/responses";
import { pinStarred, splitStarred } from "@/lib/stars";
import { NO_TAG_FILTER, passesTags, type PickedTags } from "@/lib/tags";
import { dayOffset, localParts } from "@/lib/whenLabel";
import type { RepeatInfo } from "@/app/contracts/responses";
import { repeatFinished, repeatMatches, splitRepeating, type RepeatRow } from "@/lib/repeating";

/**
 * FEAT-15b boards (phase 1 of Bulletin): the pure rules of the Boards view. Every project is a board (a
 * column); its tasks are cards in manual order (the server's `position` order), with a per-user filter set
 * and sort that the server keeps. Nothing here touches the network or the clock: `now` and `tz` come in.
 */

export interface BoardTask {
  task_id: string;
  title: string;
  status: TaskStatus;
  priority: TaskPriority;
  due_date: string | null;
  assignee_id: string | null;
  subInstances: readonly { status: TaskStatus }[];
  /** BUG-10: a repeating task's one row (pinned block, not a card). */
  repeat?: RepeatInfo | null;
  user_id?: string;
  /** FEAT-22: my own star: pinned on top of the column. */
  starred?: boolean;
  /** FEAT-26: the ids of my own tags. */
  tags?: readonly string[];
}

export interface BoardCtx {
  now: Date;
  tz?: string;
  /** The signed-in user (the "Me" assignee filter). */
  userId: string;
}

export const DEFAULT_FILTER_SET: BoardFilterSet = { status: [], priority: [], due: [], assignee: "anyone", q: "" };
export const DEFAULT_BOARD_FILTERS: BoardFilters = { filters: DEFAULT_FILTER_SET, sort: "manual" };

/** Copy from the boards handover, word for word where the frames show it. */
export const BOARD_COPY = {
  listTab: "List",
  boardsTab: "Boards",
  searchAll: "Search all boards",
  searchBoard: "Search this board",
  addTask: "Add a task",
  newTask: "New task",
  addHint: "Enter to add · Esc to cancel",
  newBoard: "New board",
  emptyTitle: "Nothing on this board yet",
  emptyBody: "Add the first task, or drag one here from another board.",
  emptyArchivedBody: "This board is archived, so it stays as it is.",
  noMatch: "No tasks match these filters.",
  clear: "Clear",
  clearAll: "Clear all",
  moveUp: "Move up",
  moveDown: "Move down",
  moveTo: "Move to board…",
  edit: "Edit",
  delete: "Delete",
  status: "Status",
  priority: "Priority",
  due: "Due",
  assignee: "Assignee",
  sort: "Sort",
  noBoards: "No boards here yet",
} as const;

export const STATUS_LABELS: Record<BoardStatusFilter, string> = { Pending: "Pending", Overdue: "Overdue", Complete: "Complete" };
export const PRIORITY_ORDER: readonly TaskPriority[] = ["High", "Medium", "Low"];
export const DUE_LABELS: Record<BoardDueFilter, string> = { overdue: "Overdue", today: "Today", week: "This week", none: "No date" };
export const ASSIGNEE_LABELS: Record<BoardAssigneeFilter, string> = { anyone: "Anyone", me: "Me" };
export const SORT_LABELS: Record<BoardSort, string> = { manual: "Manual", due: "Due date", priority: "Priority" };

const time = (v: string | null | undefined): number | null => {
  if (!v) return null;
  const t = Date.parse(v);
  return Number.isNaN(t) ? null : t;
};

/** Past its due time and not done (the server's "Overdue" status may lag behind the clock). */
export function isOverdue(t: Pick<BoardTask, "status" | "due_date">, now: Date): boolean {
  if (t.status === "Complete") return false;
  if (t.status === "Overdue") return true;
  const due = time(t.due_date);
  return due !== null && due < now.getTime();
}

/** The status a filter sees: Complete, Overdue (by the clock too), else Pending. */
export function statusOf(t: Pick<BoardTask, "status" | "due_date">, now: Date): BoardStatusFilter {
  if (t.status === "Complete") return "Complete";
  return isOverdue(t, now) ? "Overdue" : "Pending";
}

/** One due bucket. "This week" is today through Sunday in the user's zone (the week starts on Monday). */
export function inDueBucket(t: Pick<BoardTask, "status" | "due_date">, bucket: BoardDueFilter, ctx: Pick<BoardCtx, "now" | "tz">): boolean {
  if (bucket === "none") return !t.due_date;
  if (!t.due_date || time(t.due_date) === null) return false;
  if (bucket === "overdue") return isOverdue(t, ctx.now);
  const off = dayOffset(t.due_date, ctx.now, ctx.tz);
  if (bucket === "today") return off === 0;
  return off >= 0 && off <= daysLeftInWeek(ctx);
}

/** Days from today to Sunday in the user's zone (0 on a Sunday): the rest of this calendar week. */
function daysLeftInWeek(ctx: Pick<BoardCtx, "now" | "tz">): number {
  return 6 - ((localParts(ctx.now, ctx.tz).weekday + 6) % 7);
}

/** Does a card pass the board's filters? Lists are OR within a group, AND across groups. */
export function matchesFilters(t: BoardTask, f: BoardFilterSet, ctx: BoardCtx): boolean {
  if (f.status.length && !f.status.includes(statusOf(t, ctx.now))) return false;
  if (f.priority.length && !f.priority.includes(t.priority)) return false;
  if (f.due.length && !f.due.some((b) => inDueBucket(t, b, ctx))) return false;
  if (f.assignee === "me" && t.assignee_id !== ctx.userId) return false;
  const q = f.q.trim().toLowerCase();
  if (q && !t.title.toLowerCase().includes(q)) return false;
  return true;
}

/** How many filters are on (the button's "Filters · 2"). The search counts as one. */
export function activeFilterCount(f: BoardFilterSet): number {
  return f.status.length + f.priority.length + f.due.length + (f.assignee === "me" ? 1 : 0) + (f.q.trim() ? 1 : 0);
}

export type ChipKey =
  | { group: "status"; value: BoardStatusFilter }
  | { group: "priority"; value: TaskPriority }
  | { group: "due"; value: BoardDueFilter }
  | { group: "assignee" }
  | { group: "q" };

/** The removable chips under a board's header, in the popover's order. */
export function filterChips(f: BoardFilterSet): { key: ChipKey; label: string }[] {
  const chips: { key: ChipKey; label: string }[] = [];
  for (const v of f.status) chips.push({ key: { group: "status", value: v }, label: STATUS_LABELS[v] });
  for (const v of f.priority) chips.push({ key: { group: "priority", value: v }, label: v });
  for (const v of f.due) chips.push({ key: { group: "due", value: v }, label: v === "none" ? "No date" : `Due: ${DUE_LABELS[v]}` });
  if (f.assignee === "me") chips.push({ key: { group: "assignee" }, label: "Assigned to me" });
  if (f.q.trim()) chips.push({ key: { group: "q" }, label: `“${f.q.trim()}”` });
  return chips;
}

/** The filter set without one chip. */
export function withoutChip(f: BoardFilterSet, key: ChipKey): BoardFilterSet {
  switch (key.group) {
    case "status":
      return { ...f, status: f.status.filter((v) => v !== key.value) };
    case "priority":
      return { ...f, priority: f.priority.filter((v) => v !== key.value) };
    case "due":
      return { ...f, due: f.due.filter((v) => v !== key.value) };
    case "assignee":
      return { ...f, assignee: "anyone" };
    case "q":
      return { ...f, q: "" };
  }
}

/** Add or remove one value of a list group, keeping the popover's order. */
export function toggleValue<T extends string>(list: readonly T[], value: T, order: readonly T[]): T[] {
  const next = list.includes(value) ? list.filter((v) => v !== value) : [...list, value];
  return order.filter((v) => next.includes(v));
}

const PRIORITY_RANK: Record<TaskPriority, number> = { High: 0, Medium: 1, Low: 2 };

/**
 * The open cards in the board's sort. `manual` keeps the server's order (position, then newest first);
 * `due` is earliest first with no date last; `priority` is High to Low. Ties keep the manual order.
 */
export function sortCards<T extends BoardTask>(open: readonly T[], sort: BoardSort): T[] {
  const indexed = open.map((t, i) => ({ t, i }));
  if (sort === "due") {
    indexed.sort((a, b) => {
      const da = time(a.t.due_date);
      const db = time(b.t.due_date);
      if (da !== db) {
        if (da === null) return 1;
        if (db === null) return -1;
        return da - db;
      }
      return a.i - b.i;
    });
  } else if (sort === "priority") {
    indexed.sort((a, b) => PRIORITY_RANK[a.t.priority] - PRIORITY_RANK[b.t.priority] || a.i - b.i);
  }
  return indexed.map((x) => x.t);
}

export interface BoardView<T extends BoardTask> {
  /** Open cards that pass the filters: starred ones first, the board's sort inside both blocks. */
  open: T[];
  /** Completed cards that pass the filters (the collapsed "Completed (n)" list), in manual order. */
  done: T[];
  /** Every open card (the header's "n open"). */
  openTotal: number;
  /** Cards shown and cards on the board, for "n of m shown" while a filter is on. */
  shown: number;
  total: number;
  filtered: boolean;
  /** BUG-10 B: the pinned "Repeating" block: rows that pass the filters (it ignores Sort), and all of them. */
  repeating: RepeatRow<T>[];
  repeatingAll: RepeatRow<T>[];
}

/** The user's local `YYYY-MM-DD` for `now`. */
export function localToday(ctx: Pick<BoardCtx, "now" | "tz">): string {
  const p = localParts(ctx.now, ctx.tz);
  return `${p.year}-${String(p.month).padStart(2, "0")}-${String(p.day).padStart(2, "0")}`;
}

/**
 * One board's cards. `holdOpen` keeps a just-ticked card in the open list for the done moment before it
 * moves down to Completed; it maps the card to the status it had before the tick.
 */
export function boardView<T extends BoardTask>(
  all: readonly T[],
  saved: BoardFilters,
  ctx: BoardCtx,
  holdOpen: ReadonlyMap<string, TaskStatus> = new Map(),
  /** FEAT-26: my tag filter of this board. */
  tags: PickedTags = NO_TAG_FILTER
): BoardView<T> {
  // FEAT-25: a repeat whose N times are all done sits with the completed cards, once its message has been shown.
  const { plain: tasks, repeating: repeatingAll } = splitRepeating(all, (t) => repeatFinished(t) && !holdOpen.has(t.task_id));
  const today = localToday(ctx);
  const repeating = repeatingAll.filter((t) => passesTags(t, tags) && repeatMatches(t, saved.filters, { today, userId: ctx.userId }));
  const isOpen = (t: T) => t.status !== "Complete" || holdOpen.has(t.task_id);
  // A card held for its done moment is filtered with the status it had before the tick (an explicit
  // Overdue stays Overdue), so the animation plays.
  const pass = (t: T) => {
    const before = holdOpen.get(t.task_id);
    return passesTags(t, tags) && matchesFilters(before && t.status === "Complete" ? { ...t, status: before } : t, saved.filters, ctx);
  };
  const openAll = tasks.filter(isOpen);
  const open = pinStarred(sortCards(openAll.filter(pass), saved.sort));
  const done = tasks.filter((t) => !isOpen(t) && pass(t));
  const filtered = activeFilterCount(saved.filters) > 0 || tags.tags.length > 0;
  return {
    open,
    done,
    openTotal: openAll.length,
    shown: open.length + done.length + repeating.length,
    total: tasks.length + repeatingAll.length,
    filtered,
    repeating,
    repeatingAll,
  };
}

/** "7 open"; while a filter is on, "3 of 7 open". */
export const openCountText = (n: number, shown = n) => (shown === n ? `${n} open` : `${shown} of ${n} open`);
export const shownText = (shown: number, total: number) => `${shown} of ${total} shown`;
export const completedText = (n: number) => `Completed (${n})`;

/** "1/4": done subtasks of all; null without subtasks. */
export function subtaskText(t: Pick<BoardTask, "subInstances">): string | null {
  const n = t.subInstances.length;
  if (!n) return null;
  return `${t.subInstances.filter((s) => s.status === "Complete").length}/${n}`;
}

/**
 * The card's due words (handover): "Overdue · Mon", "Today", "Tomorrow", a weekday for the rest of this
 * calendar week ("Fri"; the week ends Sunday), else "12 Nov". Null without a date.
 */
export function cardDueText(t: Pick<BoardTask, "status" | "due_date">, ctx: Pick<BoardCtx, "now" | "tz">): string | null {
  if (!t.due_date || time(t.due_date) === null) return null;
  const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
  const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  const p = localParts(new Date(t.due_date), ctx.tz);
  const off = dayOffset(t.due_date, ctx.now, ctx.tz);
  // A bare weekday only for the past six days or the rest of this calendar week (as "This week").
  const weekday = (off >= -6 && off < 0) || (off >= 0 && off <= daysLeftInWeek(ctx));
  const short = weekday ? WEEKDAYS[p.weekday] : `${p.day} ${MONTHS[p.month - 1]}`;
  if (isOverdue(t, ctx.now)) return off === 0 ? "Overdue · Today" : `Overdue · ${short}`;
  if (off === 0) return "Today";
  if (off === 1) return "Tomorrow";
  return short;
}

/** A move request's neighbours: land right after `beforeId`, or right before `afterId`, or at the top. */
export interface MoveSlot {
  beforeId?: string;
  afterId?: string;
}

/**
 * Keyboard moves inside a board (manual sort only). `order` is the board's open cards in manual order,
 * filters off, so a hidden card is never jumped by accident. Null when the card can't go that way.
 */
export function keyboardSlot(order: readonly { task_id: string }[], taskId: string, dir: "up" | "down"): MoveSlot | null {
  const i = order.findIndex((t) => t.task_id === taskId);
  if (i < 0) return null;
  if (dir === "up") return i > 0 ? { afterId: order[i - 1].task_id } : null;
  return i < order.length - 1 ? { beforeId: order[i + 1].task_id } : null;
}

/**
 * Archived boards are read-only, as in the task editor (archived projects aren't selectable): no new tasks,
 * no card moves into, out of or within them.
 */
export function boardReadOnly(status: string): boolean {
  return status === "archived";
}

/**
 * Every card's keyboard moves at once (one pass per board, not one per card): the same slots as
 * `keyboardSlot`, keyed by task id.
 */
export function keyboardSlots(order: readonly { task_id: string }[]): Map<string, { up: MoveSlot | null; down: MoveSlot | null }> {
  const out = new Map<string, { up: MoveSlot | null; down: MoveSlot | null }>();
  order.forEach((t, i) =>
    out.set(t.task_id, {
      up: i > 0 ? { afterId: order[i - 1].task_id } : null,
      down: i < order.length - 1 ? { beforeId: order[i + 1].task_id } : null,
    })
  );
  return out;
}

/**
 * Where a drop lands: `list` is the column's cards as drawn, without the dragged card, and `index` the
 * slot it was dropped in (0 = top). Dropping on another board's top is `{}`.
 */
export function dropSlot(list: readonly { task_id: string }[], index: number): MoveSlot {
  if (index <= 0) return list.length ? { afterId: list[0].task_id } : {};
  return { beforeId: list[Math.min(index, list.length) - 1].task_id };
}

/**
 * FEAT-22: keyboard moves stay among the pinned cards, or among the rest: the pinned block always shows on top, so
 * a move across its edge would change nothing on screen.
 */
export function pinnedKeyboardSlots(order: readonly { task_id: string; starred?: boolean }[]): ReturnType<typeof keyboardSlots> {
  const { starred, rest } = splitStarred(order);
  return new Map([...keyboardSlots(starred), ...keyboardSlots(rest)]);
}

/**
 * FEAT-22: a drop inside a board. Null when nothing moves: the card was dropped on itself, or across the edge of
 * the pinned block (`edge`). `drawn` is the column as drawn.
 */
export function dropWithin(
  drawn: readonly { task_id: string; starred?: boolean }[],
  taskId: string,
  overId: string
): { slot: MoveSlot } | { edge: true } | null {
  const task = drawn.find((t) => t.task_id === taskId);
  const over = drawn.find((t) => t.task_id === overId);
  if (!task || !over || task === over) return null;
  if (!!task.starred !== !!over.starred) return { edge: true };
  const group = drawn.filter((t) => !!t.starred === !!task.starred);
  const down = group.indexOf(over) > group.indexOf(task);
  const others = group.filter((t) => t !== task);
  return { slot: dropSlot(others, others.indexOf(over) + (down ? 1 : 0)) };
}

/** FEAT-22: a drop on another board lands in the card's own block (pinned or not), at the nearest place to the drop. */
export function dropOnto(
  drawn: readonly { task_id: string; starred?: boolean }[],
  task: { task_id: string; starred?: boolean },
  overId: string | null
): MoveSlot {
  const group = drawn.filter((t) => !!t.starred === !!task.starred && t.task_id !== task.task_id);
  const at = overId ? group.findIndex((t) => t.task_id === overId) : -1;
  if (at >= 0) return dropSlot(group, at);
  // Over the other block: a pinned card stops at the end of the pinned ones, another card at the top of the rest.
  const overOther = overId !== null && drawn.some((t) => t.task_id === overId);
  return dropSlot(group, overOther && !task.starred ? 0 : group.length);
}

/** The 1-based place a card will have among `list` (the column without it) after landing at `slot`. */
export function landedPosition(list: readonly { task_id: string }[], slot: MoveSlot): number {
  if (slot.beforeId) return list.findIndex((t) => t.task_id === slot.beforeId) + 2;
  if (slot.afterId) return Math.max(1, list.findIndex((t) => t.task_id === slot.afterId) + 1);
  return 1;
}

/** The live region's words after a move (handover). */
export const moveAnnouncement = (board: string, position: number) => `Moved to ${board}, position ${position}`;

/**
 * The cached list after a move, before the server answers: the task leaves `from` and lands in `to`
 * right after `beforeId`, else right before `afterId`, else first. A neighbour that is not in the list
 * puts it first. The same list for `from` and `to` reorders. Pure; returns new arrays.
 */
export function moveInLists<T extends { task_id: string }>(
  from: readonly T[],
  to: readonly T[],
  task: T,
  slot: MoveSlot
): { from: T[]; to: T[] } {
  const same = from === to;
  const nextFrom = from.filter((t) => t.task_id !== task.task_id);
  const base = same ? nextFrom : to.filter((t) => t.task_id !== task.task_id);
  let at = 0;
  if (slot.beforeId) {
    const i = base.findIndex((t) => t.task_id === slot.beforeId);
    at = i < 0 ? 0 : i + 1;
  } else if (slot.afterId) {
    at = Math.max(0, base.findIndex((t) => t.task_id === slot.afterId));
  }
  const nextTo = [...base.slice(0, at), task, ...base.slice(at)];
  return { from: same ? nextTo : nextFrom, to: nextTo };
}
