import type { ResolvedMode } from "@/lib/appearance";
import { clockTime, monthName } from "@/lib/whenLabel";

/**
 * Board 11 (plan 55-R4b §2), word for word. The delete dialog's title and body and "Timer sound" are proposed
 * copy (not drawn); API tokens and Connected apps keep FEAT-07's own copy.
 */
export const SETTINGS_COPY = {
  title: "Settings",
  account: {
    title: "Account",
    description: "Your name shows in the greeting on Today. Nobody else sees it.",
    name: "Name",
    username: "Username",
    email: "Email",
    save: "Save changes",
  },
  appearance: {
    title: "Appearance",
    description: "System matches your device and switches with it at night.",
    theme: "Theme",
    mode: "Mode",
  },
  notifications: {
    title: "Notifications",
    description: "Only things about your own tasks. Nothing promotional.",
    inApp: "In the app",
  },
  password: {
    title: "Password",
    button: "Change password",
    dialogTitle: "Change your password",
    current: "Current password",
    next: "New password",
    cancel: "Cancel",
    submit: "Change password",
    done: "Password changed. Other devices are signed out.",
  },
  apiTokens: { title: "Connect an AI assistant", description: "Let an AI assistant read and add your tasks." },
  connectedApps: { title: "Connected apps", description: "Apps you allowed to use your account." },
  // FEAT-06: the Feedback page, reachable from Settings as well as the account menu.
  feedback: {
    title: "Feedback",
    description: "Tell us about a bug or an idea.",
    body: "Every message is read. It helps decide what gets fixed and built next.",
    button: "Send feedback",
  },
  deleteAccount: {
    title: "Delete account",
    description: "Removes your projects, tasks and history for good.",
    body: "You'll be asked to confirm. If you only need a break, you can switch off every notification above instead.",
    button: "Delete account",
    dialogTitle: "Delete your account?",
    dialogBody:
      "Your account stops working right away. After 30 days your projects, tasks, chats and history are removed for good, and people in your shared projects lose access to them.",
    password: "Password",
    keep: "Keep my account",
    confirm: "Delete account",
  },
} as const;

/** Board 11's switches (title, description), plus "Timer sound" (kept, not drawn: today's `soundFx`). */
export const PREFERENCE_ROWS = [
  { key: "notifyTaskReminders", title: "Task reminders", description: "At 09:00 on the day a task is due." },
  { key: "notifyFocusFinished", title: "Focus session finished", description: "When the timer rings, with the task name." },
  { key: "notifyDailySummary", title: "Daily summary", description: "At 08:00, what you got done yesterday." },
] as const;

export const TIMER_SOUND_ROW = { title: "Timer sound", description: "Plays a sound when a round ends." } as const;

/** Board 11's mode cards: name and the muted line; System adds what the device shows now. */
export const MODE_CARDS = [
  { value: "light", name: "Light", hint: "Always light" },
  { value: "dark", name: "Dark", hint: "Always dark" },
  { value: "system", name: "System", hint: "Default" },
] as const;

/** "Default · now dark" for System; the others' fixed line. */
export function modeHint(value: "light" | "dark" | "system", resolved: ResolvedMode): string {
  const card = MODE_CARDS.find((c) => c.value === value)!;
  return value === "system" ? `${card.hint} · now ${resolved}` : card.hint;
}

/** "Last changed in August." ("August 2025" outside this year); null: never changed since signing up. */
export function passwordChangedText(at: string | null | undefined, now: Date = new Date(), tz?: string): string {
  if (!at) return "Not changed since you signed up.";
  return `Last changed in ${monthName(at, now, tz)}.`;
}

/** "Saved at 10:42". */
export function savedAtText(at: Date, tz?: string): string {
  return `Saved at ${clockTime(at, tz)}`;
}

/** Today's timer always played a sound, so only an explicit "false" turns it off. */
export function soundOn(soundFx: string | null | undefined): boolean {
  return soundFx !== "false";
}
