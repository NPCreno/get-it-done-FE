import type { TrashItem, TrashKind } from "@/app/contracts/trash";
import { shortDate } from "./whenLabel";

/** FEAT-21: the Trash page's words. Pure, so tests pin them. */
export const TRASH_COPY = {
  title: "Trash",
  subtitle: "Deleted tasks, repeating tasks, projects and files stay here for 30 days, then they go for good.",
  emptyTitle: "Nothing in the trash",
  emptyBody: "When you delete a task or a project, it waits here for 30 days in case you want it back.",
  restore: "Restore",
  deleteForever: "Delete forever",
  confirmTitle: "Delete this for good?",
  confirmBody: "It won't come back.",
  restored: "Restored",
  deleted: "Deleted for good",
} as const;

const KIND_LABEL: Record<TrashKind, string> = {
  task: "Task",
  series: "Repeating task",
  project: "Project",
  file: "File",
};

export function trashKindLabel(kind: TrashKind): string {
  return KIND_LABEL[kind];
}

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

/** The line under the title: "Task · Garden", "Repeating task · Garden · 30 copies", "Project · 4 tasks". */
export function trashDetail(item: Pick<TrashItem, "kind" | "project_title" | "count">): string {
  const parts: string[] = [trashKindLabel(item.kind)];
  if (item.kind !== "project" && item.project_title) parts.push(item.project_title);
  if (item.kind === "series" && item.count !== null) parts.push(plural(item.count, "copy", "copies"));
  if (item.kind === "project" && item.count !== null) parts.push(plural(item.count, "task", "tasks"));
  return parts.join(" · ");
}

const DAY_MS = 86_400_000;

/** Whole days left before the purge, at least 0 ("today" when under a day). */
export function daysLeft(purgeAt: string, now: Date): number {
  return Math.max(0, Math.floor((new Date(purgeAt).getTime() - now.getTime()) / DAY_MS));
}

/** "Deleted Thu 24 Dec · Goes for good in 29 days" (the local zone). */
export function trashWhen(item: Pick<TrashItem, "trashedAt" | "purgeAt">, now: Date, tz?: string): string {
  const left = daysLeft(item.purgeAt, now);
  const goes = left === 0 ? "Goes for good today" : `Goes for good in ${plural(left, "day", "days")}`;
  return `Deleted ${shortDate(item.trashedAt, now, tz)} · ${goes}`;
}
