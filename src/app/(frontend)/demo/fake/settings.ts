import type { Clock } from "./clock";
import { DAY_MS, HOUR_MS, iso } from "./clock";
import type { DemoStore } from "./store";

/**
 * R4 (plan 55-R4b §4): the demo's notifications and settings, so the new routes answer offline. Seeded with
 * board 10's seven rows, placed relative to the demo clock (three today, two yesterday, two earlier). Kept on
 * the store instance (created on first use), so a demo reset starts over.
 */
export interface DemoNotification {
  notif_id: string;
  type: string;
  title: string;
  message: string | null;
  read: boolean;
  actionType: null;
  actionTarget: string | null;
  createdAt: string;
}

export interface DemoPreferences {
  notifyTaskReminders: boolean;
  notifyFocusFinished: boolean;
  notifyDailySummary: boolean;
  notifyWeeklyRecap: boolean;
  timeZone: string | null;
  passwordChangedAt: string | null;
  createdAt: string;
}

interface DemoSettings {
  notifications: DemoNotification[];
  preferences: DemoPreferences;
}

const MIN = 60_000;
const settingsOf = new WeakMap<DemoStore, DemoSettings>();

/** Board 10's rows, newest first. */
export function seedNotifications(now: number): DemoNotification[] {
  const row = (n: number, type: string, read: boolean, title: string, message: string, ago: number, target: string | null): DemoNotification => ({
    notif_id: `demo-notif-${n}`,
    type,
    title,
    message,
    read,
    actionType: null,
    actionTarget: target,
    createdAt: iso(now - ago),
  });
  return [
    row(1, "focusFinished", false, "Focus session finished", "Draft Q4 budget notes. Take five, then pick the next task.", 20 * MIN, "/dashboard"),
    row(2, "taskDue", false, "Write the About page draft is due today", "In Website refresh. You planned 2 sessions and have done 1.", 100 * MIN, "/dashboard"),
    row(3, "dailySummary", true, "Yesterday's summary", "4 of 5 done and 2 h 05 min focused. Book the dentist is still open.", 160 * MIN, "/dashboard"),
    row(4, "projectProgress", false, "Move flat is past halfway", "9 of 16 tasks done. Next up: book the van for the 28th.", DAY_MS - 4 * HOUR_MS, "/dashboard"),
    row(5, "taskDue", true, "Book the van for the 28th was due Friday", "Give it a new day, or leave it where it is.", DAY_MS + 2 * HOUR_MS, "/dashboard"),
    row(6, "dailySummary", true, "Your week so far", "Monday to Wednesday: 12 tasks done.", 3 * DAY_MS, "/dashboard"),
    row(7, "info", true, "Reminders are on", "You'll get a nudge at 09:00 about tasks due that day. You can change this in Settings.", 5 * DAY_MS, null),
  ];
}

export function demoSettings(store: DemoStore, clock: Clock): DemoSettings {
  let s = settingsOf.get(store);
  if (!s) {
    s = {
      notifications: seedNotifications(clock.now()),
      preferences: {
        notifyTaskReminders: true,
        notifyFocusFinished: true,
        notifyDailySummary: true,
        notifyWeeklyRecap: false,
        timeZone: null,
        passwordChangedAt: null,
        createdAt: iso(clock.now() - 90 * DAY_MS),
      },
    };
    settingsOf.set(store, s);
  }
  return s;
}

export function notificationsPage(store: DemoStore, clock: Clock, filter: unknown) {
  const all = demoSettings(store, clock).notifications;
  const items = filter === "unread" ? all.filter((n) => !n.read) : all;
  return { items, unread_count: all.filter((n) => !n.read).length, next_cursor: null };
}

export function markRead(store: DemoStore, clock: Clock, id: string): boolean {
  const n = demoSettings(store, clock).notifications.find((x) => x.notif_id === id);
  if (!n || store.retired) return false;
  n.read = true;
  return true;
}

export function markAllRead(store: DemoStore, clock: Clock): number {
  if (store.retired) return 0;
  const unread = demoSettings(store, clock).notifications.filter((n) => !n.read);
  unread.forEach((n) => (n.read = true));
  return unread.length;
}

export function clearAll(store: DemoStore, clock: Clock): void {
  if (store.retired) return;
  demoSettings(store, clock).notifications.length = 0;
}

const SWITCHES = ["notifyTaskReminders", "notifyFocusFinished", "notifyDailySummary", "notifyWeeklyRecap"] as const;

/** A whitelist like the BE's DTO: booleans for the four switches, a short string for the zone. */
export function updatePreferences(store: DemoStore, clock: Clock, body: unknown): DemoPreferences | null {
  const prefs = demoSettings(store, clock).preferences;
  if (store.retired || typeof body !== "object" || body === null) return null;
  const b = body as Record<string, unknown>;
  for (const k of Object.keys(b)) if (![...SWITCHES, "timeZone"].includes(k)) return null;
  for (const k of SWITCHES) if (k in b && typeof b[k] !== "boolean") return null;
  if ("timeZone" in b && (typeof b.timeZone !== "string" || b.timeZone.length === 0 || b.timeZone.length > 64)) return null;
  for (const k of SWITCHES) if (k in b) prefs[k] = b[k] as boolean;
  if (typeof b.timeZone === "string") prefs.timeZone = b.timeZone;
  return prefs;
}
