import { analyticsFeedbackReadPath, analyticsPath } from "@/app/api/paths";
import {
  EngagementSchema,
  FeedbackPageSchema,
  GrowthSchema,
  HealthSchema,
  type Engagement,
  type FeedbackPage,
  type Growth,
  type Health,
} from "@/app/contracts/analytics";
import { isCmsAdmin } from "@/cms/roles";

/** Render may be asleep; the dashboard waits a little less than the BFF routes do. */
const TIMEOUT_MS = 45_000;

/** `ref` is a short code shown on an error card (status or NET), never anything from the request. */
export type AnalyticsResult<T> = { ok: true; data: T } | { ok: false; reason: "secret" | "backend"; ref: string };

type Query = Record<string, string | undefined>;
type Schema<T> = { safeParse(v: unknown): { success: true; data: T } | { success: false } };

/**
 * ANL-01: reads one analytics answer from the BE with the internal secret. Server only, and only after the caller
 * passed `isCmsAdmin` (the `user` argument is Payload's own session user, checked again here so no caller can skip
 * it). The secret never leaves the server; the browser never calls these BE routes.
 */
async function call<T>(
  user: unknown,
  path: string,
  init: { query?: Query; method?: "GET" | "POST" },
  schema: Schema<T>
): Promise<AnalyticsResult<T>> {
  if (!isCmsAdmin(user)) throw new Error("Analytics is for CMS admins only.");
  const secret = process.env.INTERNAL_API_SECRET;
  if (!secret) return { ok: false, reason: "secret", ref: "AN-SECRET" };
  const q = new URLSearchParams();
  for (const [k, v] of Object.entries(init.query ?? {})) if (v !== undefined && v !== "") q.set(k, v);
  const qs = q.toString();
  try {
    const res = await fetch(`${process.env.NEXT_PUBLIC_API_URL}${path}${qs ? `?${qs}` : ""}`, {
      method: init.method ?? "GET",
      headers: { "X-Internal-Secret": secret },
      signal: AbortSignal.timeout(TIMEOUT_MS),
      cache: "no-store",
    });
    const body = (await res.json().catch(() => null)) as { data?: unknown } | null;
    const parsed = res.status === 200 ? schema.safeParse(body?.data) : { success: false as const };
    if (!parsed.success) {
      console.error("[analytics] backend answered", res.status, path);
      return { ok: false, reason: "backend", ref: `AN-${res.status === 200 ? "SHAPE" : res.status}` };
    }
    return { ok: true, data: parsed.data };
  } catch (error) {
    const name = error instanceof Error ? error.name : "unknown";
    console.error("[analytics] request failed:", name, path);
    return { ok: false, reason: "backend", ref: name === "TimeoutError" ? "AN-TIMEOUT" : "AN-NET" };
  }
}

export const readGrowth = (user: unknown, query: Query) =>
  call<Growth>(user, analyticsPath("growth"), { query }, GrowthSchema);
export const readEngagement = (user: unknown, query: Query) =>
  call<Engagement>(user, analyticsPath("engagement"), { query }, EngagementSchema);
export const readHealth = (user: unknown, query: Query) =>
  call<Health>(user, analyticsPath("health"), { query }, HealthSchema);
export const readFeedback = (user: unknown, query: Query) =>
  call<FeedbackPage>(user, analyticsPath("feedback"), { query }, FeedbackPageSchema);

const ReadSchema: Schema<{ id: string; read: true }> = {
  safeParse: (v) => {
    const o = v as { id?: unknown; read?: unknown } | null;
    return typeof o?.id === "string" && o.read === true ? { success: true, data: { id: o.id, read: true } } : { success: false };
  },
};

/** Marks one feedback read. `id` must look like a uuid; anything else never reaches the BE. */
export function markFeedbackRead(user: unknown, id: string) {
  if (!/^[0-9a-f-]{36}$/i.test(id)) return Promise.resolve({ ok: false as const, reason: "backend" as const, ref: "AN-400" });
  return call(user, analyticsFeedbackReadPath(id), { method: "POST" }, ReadSchema);
}
