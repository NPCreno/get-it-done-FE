import { cache } from "react";
import { readEngagement, readFeedback, readGrowth, readHealth } from "@/lib/analytics/server";
import { backendQuery, type View } from "./view";

/**
 * ANL-01: one BE read per answer per request (React `cache`), shared by every card that shows part of it. Each
 * card awaits its loader inside its own Suspense boundary, so the page frame shows at once and a failed answer
 * only breaks the cards that need it. `user` is Payload's session user; the readers check the admin role again.
 */
type Key = string;
const keyOf = (view: Pick<View, "range" | "compare">, extra: Record<string, string> = {}): Key =>
  JSON.stringify({ ...backendQuery(view), ...extra });

const growth = cache((user: unknown, key: Key) => readGrowth(user, JSON.parse(key)));
const engagement = cache((user: unknown, key: Key) => readEngagement(user, JSON.parse(key)));
const health = cache((user: unknown, key: Key) => readHealth(user, JSON.parse(key)));
const feedback = cache((user: unknown, key: Key) => readFeedback(user, JSON.parse(key)));

export const loadGrowth = (user: unknown, view: View) => growth(user, keyOf(view));
export const loadEngagement = (user: unknown, view: View) => engagement(user, keyOf(view));
export const loadHealth = (user: unknown, view: View) => health(user, keyOf(view));
export const loadFeedback = (user: unknown, view: View, extra: Record<string, string> = {}) =>
  feedback(user, keyOf(view, extra));
/** The sidebar badge: unread feedback (any range). */
export const loadUnread = (user: unknown) => feedback(user, JSON.stringify({ days: "1", limit: "1" }));

export type Loaded<T> = Promise<{ ok: true; data: T } | { ok: false; ref: string }>;
