import { SHELL_NAV } from "../shell/shellNav";

/**
 * ARCH-04: the words of the route error, not-found and widget fallbacks, and the pure helpers they use.
 * Kept apart from the components so tests can pin them without a DOM.
 */
export const ERROR_COPY = {
  title: "Something went wrong",
  /** In the app shell: names the page, so the sidebar still makes sense around it. */
  appBody: (page: string) => `${page} hit a problem and couldn't be shown. Anything you already saved is safe.`,
  pageBody: "This page hit a problem and couldn't be shown. Anything you already saved is safe.",
  retry: "Try again",
  retrying: "Trying again…",
  home: "Go to Today",
  homePublic: "Go to the homepage",
  reference: (id: string) => `Error reference: ${id}`,
  notFoundTitle: "Page not found",
  notFoundBody: "This page doesn't exist, or it has moved.",
  widget: (name: string) => `${name} couldn't be shown.`,
  globalTitle: "Get it done hit a problem",
  globalBody: "The app couldn't start this page. Try again, or reload in a moment.",
} as const;

/** Same rule as the nav's `isActivePath` (kept here: that module is a client module, and the not-found pages are not). */
function onPath(pathname: string | null | undefined, href: string): boolean {
  if (!pathname) return false;
  const path = pathname.split(/[?#]/)[0].replace(/\/+$/, "") || "/";
  return path === href || path.startsWith(`${href}/`);
}

/** The shell's name for the page at `pathname` ("Projects", "My month"); "This page" when no nav item matches. */
export function pageNameFor(pathname: string | null | undefined): string {
  return SHELL_NAV.find((n) => onPath(pathname, n.href))?.label ?? "This page";
}

/**
 * A server error's digest (Next sends a hash, never the message, in production), so a report can be matched to
 * the server log. Client errors have none. Only short word characters, so nothing odd reaches the page.
 */
export function errorReference(error: unknown): string | null {
  if (typeof error !== "object" || error === null || !("digest" in error)) return null;
  const digest = (error as { digest?: unknown }).digest;
  return typeof digest === "string" && /^[\w-]{1,64}$/.test(digest) ? digest : null;
}

/** FEAT-16f, ARCH-04: the shell's content fills the screen only on Today in Bulletin mode (the layout owns `wide`). */
export function shellWide(pathname: string | null | undefined, dashboardMode: string | null | undefined): boolean {
  return dashboardMode === "bulletin" && onPath(pathname, "/dashboard");
}
