/**
 * FEAT-22 stars (direction C, "Pinned + filter tab"): the pure rules. A star is private to its user; a repeating
 * task's star belongs to the series, so every copy of it shares one star. Nothing here touches the network.
 */

export interface StarRow {
  task_id: string;
  starred?: boolean;
}

/** Past this many pinned rows a list shows "N starred" with "Show all". */
export const STAR_PREVIEW = 7;
/** The star toast stays 4 s (the page's other toasts stay 5 s). */
export const STAR_TOAST_MS = 4_000;
export const STAR_MOTION = { popMs: 160, slideMs: 220, reducedMs: 120 } as const;

export const STAR_VIEWS = ["all", "starred", "everywhere"] as const;
export type StarView = (typeof STAR_VIEWS)[number];

export const STAR_COPY = {
  tabsLabel: "Show",
  all: "All",
  starred: "Starred",
  everywhere: "Starred everywhere",
  /** The third tab on a phone, where the full label doesn't fit. */
  everywhereShort: "All projects",
  showAll: "Show all",
  showFewer: "Show fewer",
  on: "Starred · moved to the top",
  /** A finished task keeps its star but isn't pinned. */
  onDone: "Starred",
  off: "Unstarred",
  onFailed: "Couldn't star that. Check your connection.",
  offFailed: "Couldn't unstar that. Check your connection.",
  emptyTitle: "Nothing starred here yet",
  emptyBody: "Tap the star on a task to keep it at the top of this list.",
  everywhereEmptyTitle: "No starred tasks",
  everywhereEmptyBody: "Star what matters most today. It will wait for you at the top.",
  noProject: "No project",
  /** Boards: a drag can't cross the edge of the pinned cards. */
  boardEdge: "Starred cards stay together at the top of the board.",
} as const;

/** Still starred and not finished (the server hides finished ones; this follows a change made here at once). */
export const isStarredOpen = (t: { starred: boolean; status: string }) => t.starred && t.status !== "Complete";

export const starLabel = (starred: boolean, title: string) => `${starred ? "Unstar" : "Star"} ${title}`;
export const pinnedCountText = (n: number) => `${n} starred`;

/** The editor's line under a starred task's title. */
export function editorStarNote(projectTitle: string | null | undefined): string {
  const p = projectTitle?.trim();
  return p ? `Starred · stays at the top of Today and ${p}` : "Starred · stays at the top of Today";
}

/** The starred rows and the rest, each in the order they came. */
export function splitStarred<T extends StarRow>(rows: readonly T[]): { starred: T[]; rest: T[] } {
  const starred: T[] = [];
  const rest: T[] = [];
  for (const r of rows) (r.starred ? starred : rest).push(r);
  return { starred, rest };
}

/** Starred rows first; the current sort holds inside both blocks. */
export function pinStarred<T extends StarRow>(rows: readonly T[]): T[] {
  const { starred, rest } = splitStarred(rows);
  return [...starred, ...rest];
}

/** FEAT-23: a list's two sort groups: the pinned rows and the rest. */
export function pinnedGroups<T extends StarRow>(rows: readonly T[]) {
  const { starred, rest } = splitStarred(rows);
  return [
    { key: "starred", label: STAR_COPY.starred, rows: starred },
    { key: "rest", label: "Everything else", rows: rest },
  ];
}

export interface PinnedView<T> {
  starred: T[];
  rest: T[];
  /** Every pinned row, shown or not. */
  total: number;
  /** The "N starred" line's button; null when they all fit. */
  toggle: string | null;
}

export function pinnedView<T extends StarRow>(rows: readonly T[], expanded: boolean, limit = STAR_PREVIEW): PinnedView<T> {
  const { starred, rest } = splitStarred(rows);
  const over = starred.length > limit;
  return {
    starred: over && !expanded ? starred.slice(0, limit) : starred,
    rest,
    total: starred.length,
    toggle: over ? (expanded ? STAR_COPY.showFewer : STAR_COPY.showAll) : null,
  };
}

/** Changes exactly when the set of pinned rows changes (the rows slide only then). */
export const starKeyOf = (rows: readonly StarRow[]): string =>
  rows
    .filter((r) => r.starred)
    .map((r) => r.task_id)
    .sort()
    .join("|");

/** The series a row belongs to, if any. */
export const seriesOf = (t: { template_id?: string | null; repeat?: { template_id: string } | null }): string | null =>
  t.template_id ?? t.repeat?.template_id ?? null;

export interface StarPatch {
  taskId: string;
  templateId: string | null;
  to: boolean;
}

/** Sets the star on the task and on every copy of its series. Immutable; the same array when nothing changed. */
export function applyStar<T extends StarRow & { template_id?: string | null; repeat?: { template_id: string } | null }>(
  list: T[] | undefined,
  p: StarPatch
): T[] | undefined {
  if (!Array.isArray(list)) return list;
  let changed = false;
  const out = list.map((t) => {
    const mine = t.task_id === p.taskId || (p.templateId !== null && seriesOf(t) === p.templateId);
    if (!mine || !!t.starred === p.to) return t;
    changed = true;
    return { ...t, starred: p.to };
  });
  return changed ? out : list;
}

export interface StarGroup<T> {
  key: string;
  projectId: string | null;
  title: string;
  rows: T[];
}

/** "Starred everywhere": grouped by project, in the order the server sent (own projects, shared, none). */
export function groupByProject<T extends { project_id: string | null; project_title?: string | null }>(rows: readonly T[]): StarGroup<T>[] {
  const groups = new Map<string, StarGroup<T>>();
  for (const r of rows) {
    const key = r.project_id ?? "none";
    let g = groups.get(key);
    if (!g) {
      const title = r.project_id ? r.project_title?.trim() || "Untitled project" : STAR_COPY.noProject;
      groups.set(key, (g = { key, projectId: r.project_id, title, rows: [] }));
    }
    g.rows.push(r);
  }
  return [...groups.values()];
}

/** The remembered tab, per list ("today" or a project's id). */
export const starViewKey = (list: string) => `gid:stars:view:${list}`;
export const starViewOf = (v: string | null | undefined): StarView => STAR_VIEWS.find((x) => x === v) ?? "all";

/** The tab an arrow, Home or End key moves to; null for any other key. */
export function nextStarView(current: StarView, key: string): StarView | null {
  const i = STAR_VIEWS.indexOf(current);
  const n = STAR_VIEWS.length;
  if (key === "ArrowRight") return STAR_VIEWS[(i + 1) % n];
  if (key === "ArrowLeft") return STAR_VIEWS[(i + n - 1) % n];
  if (key === "Home") return STAR_VIEWS[0];
  if (key === "End") return STAR_VIEWS[n - 1];
  return null;
}
