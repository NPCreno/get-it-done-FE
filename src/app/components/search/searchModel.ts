import type { SearchProject, SearchResult, SearchTask, Tag } from "@/app/contracts/responses";
import { matchTags, tagColorVar, tasksText } from "@/lib/tags";

/**
 * FEAT-20 global search, the pure part: the query rules (the BE's `search` contract), the app's pages matched on the
 * device, the links a result opens, the keyboard shortcut and the highlighted row.
 */
export const SEARCH_RULES = {
  /** Contract `search.queryMin` / `queryMax`. */
  queryMin: 2,
  queryMax: 100,
  /** Rows per group asked of the BE (contract `search.limitMax` is 20). */
  limit: 6,
  debounceMs: 200,
} as const;

/** Trimmed, inner whitespace collapsed, cut to queryMax (the BE refuses longer). */
export function normalizeQuery(raw: string): string {
  return raw.trim().replace(/\s+/g, " ").slice(0, SEARCH_RULES.queryMax);
}

export interface SearchPage {
  label: string;
  href: string;
  /** Other words people may type for it. */
  keywords: string[];
}

/** The signed-in pages, in nav order. Matched on the device: no request. */
export const SEARCH_PAGES: SearchPage[] = [
  { label: "Today", href: "/dashboard", keywords: ["dashboard", "home", "tasks", "bulletin"] },
  { label: "Projects", href: "/projects", keywords: ["boards"] },
  { label: "Finished projects", href: "/projects?tab=finished", keywords: ["done", "completed", "boards"] },
  { label: "Archived projects", href: "/projects?tab=archived", keywords: ["archive", "boards"] },
  { label: "My month", href: "/month", keywords: ["review", "calendar", "stats"] },
  { label: "Notifications", href: "/notifications", keywords: ["alerts", "inbox", "bell"] },
  { label: "Settings", href: "/profileSettings", keywords: ["profile", "account", "password", "theme", "preferences", "tokens"] },
  { label: "Trash", href: "/trash", keywords: ["deleted", "restore", "bin"] },
  { label: "Send feedback", href: "/feedback", keywords: ["bug", "idea", "contact", "help"] },
  { label: "What's new", href: "/updates", keywords: ["updates", "release", "changelog", "news"] },
];

/** Pages whose label or keywords hold every word of the query (from queryMin characters). */
export function matchPages(q: string, pages: SearchPage[] = SEARCH_PAGES): SearchPage[] {
  const query = normalizeQuery(q).toLowerCase();
  if (query.length < SEARCH_RULES.queryMin) return [];
  const words = query.split(" ");
  return pages.filter((p) => {
    const hay = [p.label, ...p.keywords].join(" ").toLowerCase();
    return words.every((w) => hay.includes(w));
  });
}

/**
 * A task opens on its project's page, or on Today when it has none; `?task=` opens its editor there. A repeating
 * task adds `&series=` (its template), because those pages show a series as one row whose id may be another
 * occurrence's.
 */
export function taskHref(t: Pick<SearchTask, "task_id" | "project_id" | "template_id">): string {
  const params = new URLSearchParams({ task: t.task_id });
  if (t.template_id) params.set("series", t.template_id);
  const base = t.project_id ? `/projects/${encodeURIComponent(t.project_id)}` : "/dashboard";
  return `${base}?${params.toString()}`;
}

/** The task a `?task=` (and `&series=`) link asks for, among the rows a page shows; undefined when not there. */
export function findLinkedTask<T extends { task_id: string; repeat?: { template_id: string } | null }>(
  rows: readonly T[],
  taskId: string | null,
  seriesId: string | null
): T | undefined {
  if (!taskId) return undefined;
  return rows.find((r) => r.task_id === taskId) ?? (seriesId ? rows.find((r) => r.repeat?.template_id === seriesId) : undefined);
}

export function projectHref(p: Pick<SearchProject, "project_id">): string {
  return `/projects/${encodeURIComponent(p.project_id)}`;
}

export type SearchGroup = "pages" | "projects" | "tags" | "tasks";

export interface SearchItem {
  /** Unique across the list (also the option's DOM id suffix). */
  key: string;
  group: SearchGroup;
  label: string;
  /** The line under the label, or null. */
  detail: string | null;
  href: string;
  /** A project's colour dot. */
  color?: string | null;
  done?: boolean;
}

export const GROUP_LABELS: Record<SearchGroup, string> = { pages: "Pages", projects: "Projects", tags: "Tags", tasks: "Tasks" };

const PROJECT_STATUS_DETAIL: Record<string, string> = { finished: "Finished", archived: "Archived" };

function taskDetail(t: SearchTask): string | null {
  const parts: string[] = [];
  if (t.project_title) parts.push(t.project_title);
  if (t.template_id) parts.push("Repeats");
  if (t.status === "Complete") parts.push("Done");
  else if (t.status === "Overdue") parts.push("Overdue");
  return parts.length ? parts.join(" · ") : null;
}

/** One flat list in the order drawn: pages, projects, my tags (matched on the device), tasks. */
export function buildItems(q: string, result: SearchResult | undefined, myTags: readonly Tag[] = []): SearchItem[] {
  const pages: SearchItem[] = matchPages(q).map((p) => ({
    key: `page:${p.href}`,
    group: "pages",
    label: p.label,
    detail: null,
    href: p.href,
  }));
  const projects: SearchItem[] = (result?.projects ?? []).map((p) => ({
    key: `project:${p.project_id}`,
    group: "projects",
    label: p.title || "Untitled project",
    detail: [p.shared ? "Shared with you" : null, PROJECT_STATUS_DETAIL[p.status] ?? null].filter(Boolean).join(" · ") || null,
    href: projectHref(p),
    color: p.color,
  }));
  const tasks: SearchItem[] = (result?.tasks ?? []).map((t) => ({
    key: `task:${t.task_id}`,
    group: "tasks",
    label: t.title,
    detail: taskDetail(t),
    href: taskHref(t),
    color: t.project_color,
    done: t.status === "Complete",
  }));
  const tags: SearchItem[] = matchTags(q, myTags)
    .slice(0, SEARCH_RULES.limit)
    .map((t) => ({
      key: `tag:${t.id}`,
      group: "tags",
      label: `#${t.name}`,
      detail: tasksText(t.count),
      href: `/tags/${encodeURIComponent(t.id)}`,
      color: tagColorVar(t.color),
    }));
  return [...pages, ...projects, ...tags, ...tasks];
}

/** The highlighted row after an arrow key, wrapping at both ends; -1 when the list is empty. */
export function moveIndex(current: number, delta: 1 | -1, length: number): number {
  if (length <= 0) return -1;
  if (current < 0) return delta === 1 ? 0 : length - 1;
  return (current + delta + length) % length;
}

interface ShortcutEvent {
  key: string;
  metaKey: boolean;
  ctrlKey: boolean;
  altKey: boolean;
  shiftKey: boolean;
  target: EventTarget | null;
}

/** Typing in a field: "/" types a slash there, never opens search. */
function isEditable(target: EventTarget | null): boolean {
  const el = target as { tagName?: string; isContentEditable?: boolean } | null;
  if (!el) return false;
  if (el.isContentEditable) return true;
  const tag = (el.tagName ?? "").toUpperCase();
  return tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT";
}

/** Ctrl+K or Cmd+K anywhere, or "/" outside a field. */
export function isOpenShortcut(e: ShortcutEvent): boolean {
  if (e.altKey) return false;
  if ((e.metaKey || e.ctrlKey) && !e.shiftKey && e.key.toLowerCase() === "k") return true;
  return e.key === "/" && !e.metaKey && !e.ctrlKey && !isEditable(e.target);
}

/** "⌘K" on Apple devices, "Ctrl K" elsewhere. */
export function shortcutHint(platform: string): string {
  return /mac|iphone|ipad|ipod/i.test(platform) ? "⌘K" : "Ctrl K";
}
