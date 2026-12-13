import { PasswordResetStatusSchema } from "@/app/contracts/responses";
import { passwordResetPath } from "@/app/api/paths";

/**
 * FEAT-02 (plan 69b §1): whether `/forgot-password` offers "Email me a link". Read on the server from the BE's
 * public `GET /auth/password-reset`, kept for 60 s per server instance. An unreachable, slow (a Render cold
 * start) or malformed answer means email is off; that answer is kept for 10 s only, so a waking backend turns
 * email back on soon. A stale `true` is safe: the request route's 503 sends the visitor to the code tab.
 */
export const EMAIL_STATUS_TTL_MS = 60_000;
export const EMAIL_STATUS_OFF_TTL_MS = 10_000;
export const EMAIL_STATUS_TIMEOUT_MS = 3_000;

/** True only for a success envelope whose `data.emailEnabled` is `true`. */
export function emailEnabledFrom(json: unknown): boolean {
  if (typeof json !== "object" || json === null) return false;
  const env = json as Record<string, unknown>;
  if (env.status !== "success") return false;
  const parsed = PasswordResetStatusSchema.safeParse(env.data);
  return parsed.success && parsed.data.emailEnabled;
}

let cached: { value: boolean; until: number } | null = null;
let inFlight: Promise<boolean> | null = null;

async function fetchEmailEnabled(): Promise<boolean> {
  const base = process.env.NEXT_PUBLIC_API_URL;
  if (!base) return false;
  try {
    const res = await fetch(`${base}${passwordResetPath()}`, {
      cache: "no-store",
      headers: { Accept: "application/json" },
      signal: AbortSignal.timeout(EMAIL_STATUS_TIMEOUT_MS),
    });
    if (!res.ok) return false;
    return emailEnabledFrom(await res.json().catch(() => null));
  } catch (error) {
    console.error("[reset] email status unavailable:", error instanceof Error ? error.name : "network");
    return false;
  }
}

/** The cached read. `now` is for tests. */
export async function readEmailResetEnabled(now: number = Date.now()): Promise<boolean> {
  if (cached && now < cached.until) return cached.value;
  inFlight ??= fetchEmailEnabled().then((value) => {
    cached = { value, until: Date.now() + (value ? EMAIL_STATUS_TTL_MS : EMAIL_STATUS_OFF_TTL_MS) };
    return value;
  }).finally(() => {
    inFlight = null;
  });
  return inFlight;
}

/** Tests only: forget the cached answer. */
export function resetEmailStatusCache(): void {
  cached = null;
  inFlight = null;
}
