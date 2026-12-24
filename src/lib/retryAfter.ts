/**
 * UX-01: a friendlier "too many attempts" message. The BE's 429s carry `Retry-After` (the throttler, the
 * login and recovery lockouts, the email-link cap), so the message can say how long to wait instead of
 * "wait a minute" or "try again later". Pure, so `__tests__/retryAfter.test.ts` can pin it.
 */

/** Longer than this is not a wait we would show (a bad header); the caller keeps its fallback copy. */
const MAX_WAIT_SECONDS = 7 * 24 * 60 * 60;

/** The fallback when there is no usable `Retry-After` (as the consent page and login said before UX-01). */
export const TOO_MANY_ATTEMPTS = "Too many attempts. Wait a minute and try again.";

/**
 * `Retry-After` as whole seconds from now, or null. Takes delta-seconds ("120") or an HTTP date
 * ("Wed, 24 Dec 2026 07:00:00 GMT"); a date in the past, zero, junk or a wait over a week is null.
 */
export function parseRetryAfter(value: string | null | undefined, now: number = Date.now()): number | null {
  if (typeof value !== "string") return null;
  const raw = value.trim();
  if (!raw) return null;
  let seconds: number;
  if (/^\d+$/.test(raw)) {
    seconds = Number(raw);
  } else {
    const at = Date.parse(raw);
    if (Number.isNaN(at)) return null;
    seconds = Math.ceil((at - now) / 1000);
  }
  if (!Number.isFinite(seconds) || seconds < 1 || seconds > MAX_WAIT_SECONDS) return null;
  return Math.ceil(seconds);
}

/** "30 seconds", "1 minute", "89 minutes", "about 2 hours". Minutes round up; from 90 minutes, whole hours. */
export function waitPhrase(seconds: number): string {
  const s = Math.max(1, Math.ceil(seconds));
  if (s < 60) return s === 1 ? "1 second" : `${s} seconds`;
  const minutes = Math.ceil(s / 60);
  if (minutes < 90) return minutes === 1 ? "1 minute" : `${minutes} minutes`;
  return `about ${Math.round(minutes / 60)} hours`;
}

/** A sentence that only says to wait or try again ("Try again later.", "Please wait and try again."). */
const WAIT_SENTENCE = /\b(wait|try again)\b/i;

/**
 * The 429 message with the real wait. The server's own sentences are kept (they say what was limited, like
 * "You've asked for 3 links this hour."), its vague wait sentence is replaced by "Try again in 5 minutes.",
 * and text that is not a plain sentence ("ThrottlerException: Too Many Requests") becomes "Too many attempts.".
 * Without a wait this returns null, so the caller keeps today's copy.
 */
export function rateLimitMessage(serverMessage: string | null | undefined, retryAfterSeconds: number | null | undefined): string | null {
  if (retryAfterSeconds == null || !Number.isFinite(retryAfterSeconds) || retryAfterSeconds < 1) return null;
  const text = typeof serverMessage === "string" ? serverMessage.trim() : "";
  const sentences = text.match(/[^.!?]+[.!?]+/g) ?? [];
  const plain = sentences.join("").trim() === text && !/exception/i.test(text);
  const kept = plain ? sentences.map((x) => x.trim()).filter((x) => !WAIT_SENTENCE.test(x)) : [];
  const lead = kept.length ? kept.join(" ") : "Too many attempts.";
  return `${lead} Try again in ${waitPhrase(retryAfterSeconds)}.`;
}
