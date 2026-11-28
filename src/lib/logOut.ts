import { clearQueryCache } from "@/lib/query/client";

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
  window.location.href = "/";
}
