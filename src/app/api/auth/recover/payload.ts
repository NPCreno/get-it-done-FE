import { RecoverRequestSchema, type RecoverRequest } from "@/app/contracts/requests";

/**
 * FEAT-12: the only fields forwarded to the backend's `POST /auth/recover`. Anything else in the browser body is
 * dropped by the zod object. Null when invalid.
 */
export function buildRecoverPayload(raw: unknown): RecoverRequest | null {
  const parsed = RecoverRequestSchema.safeParse(raw);
  return parsed.success ? parsed.data : null;
}

/**
 * Keeps only the envelope: `status`, a string `message`, and on success `data.remaining`. A non-2xx Nest error
 * body has no `status`, so it becomes an "error" envelope with its message (the BE's 400 sentence, or its 429
 * wait message). A malformed answer is null (the route answers 502).
 */
export function toRecoverResponse(
  result: unknown,
  ok: boolean
): { status: string; message?: string; data?: { remaining: number } } | null {
  if (typeof result !== "object" || result === null) return null;
  const r = result as Record<string, unknown>;
  const message = typeof r.message === "string" ? r.message : undefined;
  if (!ok || r.status !== "success") {
    if (ok) return null;
    return { status: "error", ...(message !== undefined ? { message } : {}) };
  }
  const data = typeof r.data === "object" && r.data !== null ? (r.data as Record<string, unknown>) : null;
  const remaining = data?.remaining;
  if (typeof remaining !== "number" || !Number.isInteger(remaining) || remaining < 0) return null;
  return { status: "success", ...(message !== undefined ? { message } : {}), data: { remaining } };
}
