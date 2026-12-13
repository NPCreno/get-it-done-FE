/**
 * FEAT-02 (plan 69b): the pure rules behind password reset by email link. No DOM, no storage, no logging, so
 * `__tests__/emailReset.test.ts` can pin them. The token lives only in `/reset-password`'s component state.
 */

/* ------------------------------------------------------------------ /forgot-password's tabs */

export type ResetMethod = "email" | "code";

export const RESET_TABS_COPY = {
  label: "How to reset your password",
  email: "Email me a link",
  code: "Use a recovery code",
  /** After the request route answers 503: the page switches to the code tab and says why. */
  emailUnavailable: "Email reset isn't available right now.",
} as const;

/** `?method=` → the tab. Email is the default; with email off it is always the code tab. */
export function resetMethodOf(param: string | string[] | null | undefined, emailEnabled: boolean): ResetMethod {
  if (!emailEnabled) return "code";
  const value = Array.isArray(param) ? param[0] : param;
  return value === "code" ? "code" : "email";
}

/** The URL for a tab, keeping any other query (a login `next`, say). */
export function resetMethodHref(method: ResetMethod, search: string): string {
  const params = new URLSearchParams(search);
  params.set("method", method);
  return `?${params.toString()}`;
}

/** Where "Ask for a new link" goes. */
export const NEW_LINK_HREF = "/forgot-password?method=email";

/** What `onSend` tells `ForgotPasswordView`: sent, an error sentence to show, or "switched away" (503). */
export type SendOutcome = { kind: "sent" } | { kind: "error"; message: string } | { kind: "unavailable" };

/** How a failed request is shown: a 503 switches to the code tab; anything else shows its message. */
export function sendOutcomeOf(result: { ok: true } | { ok: false; status: number; message: string }): SendOutcome {
  if (result.ok) return { kind: "sent" };
  if (result.status === 503) return { kind: "unavailable" };
  return { kind: "error", message: result.message };
}

/* ------------------------------------------------------------------ /reset-password */

/** The BE's token shape (69a §3): base64url, at most 64 characters. */
const TOKEN = /^[A-Za-z0-9_-]{1,64}$/;

/**
 * The token from the link's fragment (`#token=…`), or null when it is missing or not a token. The fragment is
 * never sent to a server, so it is not in any request log.
 */
export function resetTokenFromHash(hash: string): string | null {
  const raw = hash.startsWith("#") ? hash.slice(1) : hash;
  if (!raw) return null;
  const token = new URLSearchParams(raw).get("token");
  return token !== null && TOKEN.test(token) ? token : null;
}

/** The address bar after the token is read: the same path and query, no fragment. */
export function urlWithoutHash(location: { pathname: string; search: string }): string {
  return `${location.pathname}${location.search}`;
}

/** The slice of `window` that `consumeResetToken` needs, so tests can pass a fake. */
export interface ResetWindow {
  location: { hash: string; pathname: string; search: string };
  history: { state: unknown; replaceState(data: unknown, unused: string, url: string): void };
}

/**
 * `/reset-password`'s first step: read the token from the fragment, then remove the fragment with
 * `history.replaceState` (keeping the router's state), so the token stays neither in the address bar nor in
 * history. Returns the token or null.
 */
export function consumeResetToken(win: ResetWindow): string | null {
  const { hash } = win.location;
  const token = resetTokenFromHash(hash);
  if (hash) win.history.replaceState(win.history.state, "", urlWithoutHash(win.location));
  return token;
}

export const RESET_PAGE_COPY = {
  title: "Set a new password",
  password: "New password",
  confirm: "Confirm new password",
  submit: "Save password",
  back: "Back to log in",
  newLink: "Ask for a new link",
  noTokenTitle: "This link isn't complete",
  noTokenText: "Open the link from the email again, or ask for a new one.",
} as const;

export const RESET_PAGE_ERRORS = {
  confirmMissing: "Type the new password again.",
  confirmMismatch: "The passwords don't match.",
} as const;

export interface NewPasswordValues {
  newPassword: string;
  confirmPassword: string;
}

export type NewPasswordErrors = Partial<Record<keyof NewPasswordValues, string>>;

/** The form's validation. `passwordError` is the signup rule (R2's `passwordHint` text). Empty object = valid. */
export function validateNewPasswordForm(
  values: NewPasswordValues,
  passwordError: (password: string) => string | null
): NewPasswordErrors {
  const errors: NewPasswordErrors = {};
  const pw = passwordError(values.newPassword);
  if (pw) errors.newPassword = pw;
  if (!values.confirmPassword) errors.confirmPassword = RESET_PAGE_ERRORS.confirmMissing;
  else if (values.confirmPassword !== values.newPassword) errors.confirmPassword = RESET_PAGE_ERRORS.confirmMismatch;
  return errors;
}

/** Where a saved password goes: log in, which shows "Password changed. …" (no codes-left sentence). */
export const EMAIL_RESET_SUCCESS_HREF = "/login?reset=1";

/**
 * How a failed save is shown. A 400 (the link is invalid, used or expired) adds "Ask for a new link"; a 429 or
 * anything else shows its message only.
 */
export function confirmFailureOf(failure: { status: number; message: string }): { message: string; newLink: boolean } {
  return { message: failure.message, newLink: failure.status === 400 };
}
