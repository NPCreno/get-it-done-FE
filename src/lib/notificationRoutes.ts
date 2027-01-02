import { NOTIFICATION_TYPES, type NotificationType } from "@/app/contracts/enums";

/**
 * Where a notification leads when its row carries no usable `actionTarget`. The old backend paths
 * (/achievements, /rewards, /tasks) are not FE routes, so those types are `null` and activating the row only
 * marks it read. FEAT-09: an assignment leads to the projects page.
 */
export const NOTIFICATION_ACTION_ROUTES: Record<NotificationType, string | null> = {
  achievement: null,
  milestone: null,
  streak: null,
  levelUp: null,
  reward: null,
  taskDue: null,
  assignment: "/projects",
  focusFinished: null,
  dailySummary: null,
  projectProgress: null,
  comment: null,
  mention: null,
  ready: null,
  info: null,
};

export function routeForNotification(type: string): string | null {
  return (NOTIFICATION_TYPES as readonly string[]).includes(type)
    ? NOTIFICATION_ACTION_ROUTES[type as NotificationType]
    : null;
}

/** The FE routes a row may link to (plan 55-R4b §1). Anything else is "no link". */
const FIXED_TARGETS = new Set(["/dashboard", "/projects", "/profileSettings"]);
/** A project id as the BE makes them (numeric or uuid), nothing that could escape the path. */
const PROJECT_TARGET = /^\/projects\/([A-Za-z0-9-]{1,64})$/;

/** FEAT-32: a task; FEAT-29: a task's comment. The ids are checked, then written into the href again. */
const TASK_TARGET = /^(\/projects\/[A-Za-z0-9-]{1,64}|\/dashboard)\?task=([A-Za-z0-9-]{1,64})$/;
const COMMENT_TARGET = /^(\/projects\/[A-Za-z0-9-]{1,64}|\/dashboard)\?task=([A-Za-z0-9-]{1,64})&comment=([0-9a-f-]{36})$/;

/**
 * R4: the row's link. The backend's `actionTarget` is only a hint: it is used when it is exactly one of the
 * FE's own routes, and the href is rebuilt here, so backend data can never send the browser elsewhere
 * (no scheme, no `//`, no query, no `..`). Otherwise the type's fixed route, or null (the row is a button).
 */
export function notificationHref(n: { type: string; actionTarget?: string | null }): string | null {
  const target = n.actionTarget;
  if (typeof target === "string") {
    if (FIXED_TARGETS.has(target)) return target;
    const m = PROJECT_TARGET.exec(target);
    if (m) return `/projects/${m[1]}`;
    const c = COMMENT_TARGET.exec(target);
    if (c) return `${c[1]}?task=${c[2]}&comment=${c[3]}`;
    const t = TASK_TARGET.exec(target);
    if (t) return `${t[1]}?task=${t[2]}`;
  }
  return routeForNotification(n.type);
}
