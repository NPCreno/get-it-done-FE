import {
  PasswordResetConfirmSchema,
  PasswordResetRequestSchema,
  type PasswordResetConfirm,
  type PasswordResetRequest,
} from "@/app/contracts/requests";

/**
 * FEAT-02 (BE 69a §3): the only fields forwarded to the backend's password-reset routes. Anything else in the
 * browser body is dropped by the zod object. Null when invalid.
 */
export function buildResetRequestPayload(raw: unknown): PasswordResetRequest | null {
  const parsed = PasswordResetRequestSchema.safeParse(raw);
  return parsed.success ? parsed.data : null;
}

export function buildResetConfirmPayload(raw: unknown): PasswordResetConfirm | null {
  const parsed = PasswordResetConfirmSchema.safeParse(raw);
  return parsed.success ? parsed.data : null;
}

export type ResetEnvelope = { status: string; message?: string; data?: Record<string, never> };

/**
 * Keeps only the envelope: `status` and a string `message` (the BE's 202 sentence, its 400 sentence, its 503
 * "isn't available" or its 429 wait message). `withData` adds the confirm route's empty `data`. A non-2xx Nest
 * error body has no `status`, so it becomes an "error" envelope. A malformed 2xx answer is null (the route
 * answers 502). Nothing from the BE beyond these two fields reaches the browser.
 */
export function toResetResponse(result: unknown, ok: boolean, withData: boolean): ResetEnvelope | null {
  if (typeof result !== "object" || result === null) return ok ? null : { status: "error" };
  const r = result as Record<string, unknown>;
  const message = typeof r.message === "string" ? r.message : undefined;
  const withMessage = message !== undefined ? { message } : {};
  if (!ok) return { status: "error", ...withMessage };
  if (r.status !== "success") return null;
  return { status: "success", ...withMessage, ...(withData ? { data: {} } : {}) };
}
