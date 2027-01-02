import { AtSign, Award, Bell, Clock, Folder, ListChecks, Link2, MessageSquare, Timer, UserPlus, type LucideIcon } from "lucide-react";
import { NOTIFICATION_FILTERS, type NotificationFilter, type NotificationType } from "@/app/contracts/enums";
import type { Notification } from "@/app/contracts/responses";
import { notificationGroup, notificationTime } from "@/lib/whenLabel";

/** Board 10, word for word; the empty states are proposed copy (plan 55-R4b §1). */
export const NOTIFICATIONS_COPY = {
  title: "Notifications",
  subtitle: "Reminders, finished sessions and your daily summary.",
  tabsLabel: "Filter notifications",
  markAll: "Mark all as read",
  clearAll: "Clear all",
  clearTitle: "Clear all notifications?",
  clearBody: "This permanently removes every notification. It cannot be undone.",
  emptyAllTitle: "No notifications yet",
  emptyAllBody: "Reminders, finished sessions and your daily summary show up here.",
  emptyUnread: "You're all caught up.",
  unreadPrefix: "Unread: ",
  more: "Loading more…",
} as const;

/** "All" and "Unread · 3" ("Unread" at 0). */
export function notificationTabs(unread: number): { value: NotificationFilter; label: string }[] {
  return [
    { value: "all", label: "All" },
    { value: "unread", label: unread > 0 ? `Unread · ${unread}` : "Unread" },
  ];
}

/** `?tab=unread` → "unread"; anything else is "all". */
export function filterFromParam(param: string | null | undefined): NotificationFilter {
  return (NOTIFICATION_FILTERS as readonly string[]).includes(param ?? "") ? (param as NotificationFilter) : "all";
}

/** The URL for a tab: All is the bare route. */
export function notificationsHref(filter: NotificationFilter): string {
  return filter === "all" ? "/notifications" : `/notifications?tab=${filter}`;
}

/** Board 10's icons per type (lucide). The old award kinds share the award. */
export const NOTIFICATION_ICONS: Record<NotificationType, LucideIcon> = {
  taskDue: Clock,
  focusFinished: Timer,
  dailySummary: ListChecks,
  projectProgress: Folder,
  comment: MessageSquare,
  mention: AtSign,
  ready: Link2,
  info: Bell,
  assignment: UserPlus,
  achievement: Award,
  milestone: Award,
  streak: Award,
  levelUp: Award,
  reward: Award,
};

export interface NotificationRowModel {
  item: Notification;
  time: string;
}

export interface NotificationDayGroup {
  name: string;
  rows: NotificationRowModel[];
}

/**
 * Groups the list (newest first, as the server sends it) by board 10's day names, in order of first
 * appearance, with each row's time label. `tz` is for tests; the browser's zone otherwise.
 */
export function groupNotifications(items: Notification[], now: Date, tz?: string): NotificationDayGroup[] {
  const groups: NotificationDayGroup[] = [];
  const byName = new Map<string, NotificationDayGroup>();
  for (const item of items) {
    const name = notificationGroup(item.createdAt, now, tz);
    let group = byName.get(name);
    if (!group) {
      group = { name, rows: [] };
      byName.set(name, group);
      groups.push(group);
    }
    group.rows.push({ item, time: notificationTime(item.createdAt, now, tz) });
  }
  return groups;
}
