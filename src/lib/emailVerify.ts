/**
 * FEAT-13 (BE FEAT-13a): the pure rules behind email verification. No DOM, no storage, no logging, so
 * `__tests__/emailVerify.test.ts` can pin them. The link's token lives only in `/verify-email`'s component state
 * (read with `consumeResetToken`, the same fragment rule as `/reset-password`).
 */
import type { EmailVerificationStatus } from "@/app/contracts/responses";

/** Where "Go to Today" and "Ask for a new link" lead: Today, where the banner offers Resend (or log in first). */
export const VERIFY_HOME_HREF = "/dashboard";

export const VERIFY_PAGE_COPY = {
  checking: "Confirming your email…",
  confirmedTitle: "Email confirmed",
  confirmedText: "Thanks. Your account is all set.",
  alreadyTitle: "Email already confirmed",
  alreadyText: "This link was used before. Nothing else to do.",
  failedTitle: "This link didn't work",
  noTokenTitle: "This link isn't complete",
  noTokenText: "Open the link from the email again, or ask for a new one on Today.",
  home: "Go to Today",
  newLink: "Ask for a new link",
  retry: "Try again",
} as const;

export type VerifyPageState =
  | { kind: "checking" }
  | { kind: "noToken" }
  | { kind: "confirmed" }
  | { kind: "already" }
  /** A 400: the link is invalid, used or expired; the BE's sentence and "Ask for a new link". */
  | { kind: "failed"; message: string }
  /** A 429, a timeout or a network error: the message and "Try again". */
  | { kind: "error"; message: string };

/** What a confirm answer turns into. */
export function verifyStateOf(
  result: { ok: true; data: { alreadyVerified: boolean } } | { ok: false; status: number; message: string }
): VerifyPageState {
  if (result.ok) return result.data.alreadyVerified ? { kind: "already" } : { kind: "confirmed" };
  if (result.status === 400) return { kind: "failed", message: result.message };
  return { kind: "error", message: result.message };
}

export const VERIFY_BANNER_COPY = {
  title: "Confirm your email",
  text: (email: string | null | undefined) =>
    email
      ? `Open the link we email to ${email} so we know it reaches you.`
      : "Open the link we email you so we know your address works.",
  resend: "Resend link",
  sending: "Sending…",
} as const;

/**
 * The banner shows only when the BE says the account is not confirmed AND it can send email. Loading, a failed
 * read (an older backend without the route answers 404), a confirmed account or email off all show nothing:
 * the banner never blocks anything.
 */
export function showVerifyBanner(status: EmailVerificationStatus | undefined): boolean {
  return status !== undefined && !status.verified && status.emailEnabled;
}

export const VERIFY_SETTINGS_COPY = {
  confirmed: "Confirmed",
  notConfirmed: "Not confirmed",
  send: "Send confirmation link",
  sending: "Sending…",
} as const;

/**
 * Settings' email row (FEAT-13, Rence Dec 24): hidden while unknown (loading, or an older backend's 404),
 * "Confirmed", or "Not confirmed" with the send button when the backend can send email.
 */
export type VerifyRowState = "hidden" | "confirmed" | "unconfirmed" | "unconfirmedNoEmail";

export function verifyRowState(status: EmailVerificationStatus | undefined): VerifyRowState {
  if (status === undefined) return "hidden";
  if (status.verified) return "confirmed";
  return status.emailEnabled ? "unconfirmed" : "unconfirmedNoEmail";
}
