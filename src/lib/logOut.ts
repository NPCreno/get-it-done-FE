import { clearQueryCache } from "@/lib/query/client";

/** What this device remembers of an account: its lists, so they open at once, and comments and descriptions not saved yet. */
const LIST_CACHES = ["gid:tags:", "gid:sorts:", "gid:table-views:", "gid:comments:", "gid:desc-draft:"];

export function clearListCaches(): void {
  try {
    for (const key of Object.keys(window.localStorage)) if (LIST_CACHES.some((c) => key.startsWith(c))) window.localStorage.removeItem(key);
  } catch {
    /* storage is blocked: nothing was kept */
  }
}

/**
 * Log out from anywhere (the account menu, Settings): revoke on the BFF (it clears both cookies), drop this
 * session's cached data and the timer, then leave for the landing page.
 */
export async function logOutAndLeave(): Promise<void> {
  try {
    await fetch("/api/auth/logout", { method: "POST" });
  } catch (error) {
    console.error("Logout request failed:", error);
  }
  clearQueryCache(); // never show this session's data to the next one
  localStorage.removeItem("pomodoroTimerState");
  clearListCaches();
  // A full page load on purpose: nothing from this session (cache, sockets, timers) survives into the next.
  // eslint-disable-next-line @next/next/no-location-assign-relative-destination
  window.location.href = "/";
}
