import { VerifyEmailRequestSchema, type VerifyEmailRequest } from "@/app/contracts/requests";

/** FEAT-13 (BE FEAT-13a): the only field forwarded to `POST /auth/verify-email`. Null when invalid. */
export function buildVerifyEmailPayload(raw: unknown): VerifyEmailRequest | null {
  const parsed = VerifyEmailRequestSchema.safeParse(raw);
  return parsed.success ? parsed.data : null;
}

export type VerifyEnvelope =
  | { status: "success"; data: { alreadyVerified: boolean } }
  | { status: "error"; message?: string };

/**
 * Keeps only what the page needs: on success `data.alreadyVerified` (a boolean), on failure the BE's sentence
 * (its 400 "invalid or has expired" or a 429 wait message). A malformed 2xx answer is null (the route answers 502).
 */
export function toVerifyResponse(result: unknown, ok: boolean): VerifyEnvelope | null {
  const r = typeof result === "object" && result !== null ? (result as Record<string, unknown>) : null;
  if (!ok) {
    const message = typeof r?.message === "string" ? r.message : undefined;
    return message !== undefined ? { status: "error", message } : { status: "error" };
  }
  if (!r || r.status !== "success") return null;
  const data = typeof r.data === "object" && r.data !== null ? (r.data as Record<string, unknown>) : null;
  if (typeof data?.alreadyVerified !== "boolean") return null;
  return { status: "success", data: { alreadyVerified: data.alreadyVerified } };
}
