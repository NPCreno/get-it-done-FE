/**
 * R1 the shell's navigation (board 07). Routes are unchanged; the labels are the board's:
 * `/dashboard` is "Today", `/profileSettings` is "Settings". RD-5 adds "My month" (`/month`).
 */
export type ShellNavKey = "today" | "projects" | "month" | "notifications" | "settings";

export interface ShellNavEntry {
  key: ShellNavKey;
  href: string;
  label: string;
}

export const SHELL_NAV: ShellNavEntry[] = [
  { key: "today", href: "/dashboard", label: "Today" },
  { key: "projects", href: "/projects", label: "Projects" },
  // RD-5 (plan 57b §3): "My month", after Projects. Board 07 doesn't draw it (a listed deviation).
  { key: "month", href: "/month", label: "My month" },
  { key: "notifications", href: "/notifications", label: "Notifications" },
  { key: "settings", href: "/profileSettings", label: "Settings" },
];

/** The logo link's name (board 07: "Get It Done, Today"); it goes to Today. */
export const LOGO_LABEL = "Get It Done, Today";
export const LOGO_HREF = "/dashboard";

/** The bell's name: "Notifications, 3 unread" (board 07); no unread, just "Notifications". */
export function bellLabel(unread: number): string {
  if (unread <= 0) return "Notifications";
  return `Notifications, ${unread > 99 ? "more than 99" : unread} unread`;
}

/** The nav counts' words for screen readers. */
export function countLabelFor(key: ShellNavKey, count: number): string | undefined {
  if (count <= 0) return undefined;
  const n = count > 99 ? "more than 99" : String(count);
  if (key === "notifications") return `${n} unread`;
  if (key === "projects") return `${n} unread chat messages`;
  return undefined;
}

/**
 * Where the shell is drawn at a viewport width (board 07's container widths): the sheet below 768, the 76 px
 * rail from 768, the 248 px sidebar from 1200. The CSS (md:, desk:) does the switching; this names it for tests.
 */
export type ShellLayout = "sheet" | "rail" | "sidebar";
export function shellLayoutAt(width: number): ShellLayout {
  if (width >= 1200) return "sidebar";
  if (width >= 768) return "rail";
  return "sheet";
}

/** The class strings of the shell's boxes, pinned by tests (BUG-06: the scroll box stays `relative`). */
export const SHELL_CLASSES = {
  root: "relative flex h-screen overflow-hidden bg-surface text-primary",
  sidebar:
    "hidden md:flex w-[76px] shrink-0 flex-col items-center gap-1 border-r border-border bg-surface-raised p-3 desk:w-[248px] desk:items-stretch desk:px-4 desk:pb-5 desk:pt-3",
  main: "flex min-w-0 flex-1 flex-col",
  topBar: "flex min-h-16 shrink-0 items-center gap-1 border-b border-border bg-surface-raised px-2 md:gap-2 md:px-6",
  /** The page, and what may sit beside it (FEAT-29 comments). */
  body: "group/page relative flex min-h-0 flex-1",
  scroll: "relative min-w-0 flex-1 overflow-y-auto overflow-x-hidden",
  content: "px-4 pb-12 pt-6 md:p-8 desk:px-12 desk:py-10",
  wrap: "mx-auto flex w-full max-w-[1040px] flex-col gap-6",
  /** FEAT-16f: the Bulletin dashboard's canvas fills the screen. */
  wrapWide: "flex w-full flex-col gap-6",
} as const;
