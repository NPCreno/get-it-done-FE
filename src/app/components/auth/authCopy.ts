import { signUpSchema } from "@/app/schemas/signUpSchema";
import { TOO_MANY_ATTEMPTS, rateLimitMessage } from "@/lib/retryAfter";

/**
 * R2 (plan 55-R2): the words of board 06, word for word, and the pure rules behind the auth pages' states.
 * Pure, so `__tests__/authCopy.test.ts` can pin them without a DOM.
 */

export const LOGIN_COPY = {
  title: "Welcome back",
  subtitle: "Log in to pick up today's list.",
  email: "Email",
  password: "Password",
  forgot: "Forgot password?",
  /** Not on board 06: kept at the user's request (plan 55-R2 addendum, a listed deviation). */
  rememberMe: "Remember me",
  submit: "Log in",
  altLead: "New here?",
  altLink: "Create an account",
} as const;

export const SIGNUP_COPY = {
  title: "Create your account",
  subtitle: "It takes a minute. Then you can write down your first task.",
  name: "Your name",
  /** Not on board 06: today's signup needs a username (a listed deviation). */
  username: "Username",
  email: "Email",
  password: "Password",
  submit: "Create account",
  terms: ["By creating an account you agree to the ", "Terms", " and ", "Privacy policy", "."],
  altLead: "Have an account?",
  altLink: "Log in",
} as const;

/** Board 06's email hint: shown for any address that is not complete. */
export const EMAIL_HINT = "Add the full address, like name@example.com.";

export const FORGOT_COPY = {
  title: "Reset your password",
  subtitle: "Enter the email you signed up with and we'll send you a link to set a new password.",
  email: "Email",
  /** Not drawn: the first send, before the board's "Send the link again". */
  send: "Send the link",
  sendAgain: "Send the link again",
  back: "Back to log in",
} as const;

/**
 * The alert after a reset request. The BE answers the same for every address (no account lookup can be
 * read from it), so the alert stays conditional too: it never says that an email was sent.
 */
export function forgotSentMessage(email: string): string {
  return `If an account uses ${email}, we've sent a reset link there. Nothing after a few minutes? Check spam, then try again.`;
}

/** Undrawn states kept from today (signup success). */
export const SIGNED_UP_COPY = {
  title: "Congratulations!",
  toDashboard: "You've successfully signed up. Redirecting to your dashboard...",
  toConsent: "You've successfully signed up. Taking you back to the connection request...",
  loginFailed: "Account created, but sign-in failed. Please log in.",
} as const;

/** The static example on the side panel (board 06), exactly as drawn. */
export const SIDE_PANEL = {
  label: "Example daily summary",
  date: "Saturday 7 November",
  headline: "All 3 done",
  rows: ["Renew passport photos", "Spanish lesson 14", "Clear the garage shelf"],
  focus: "1 h 40 min focused over 4 sessions.",
} as const;

export const LOGO_HOME_LABEL = "Get It Done home";

/* ------------------------------------------------------------------ login alert */

/** The wrong-credentials sentence. "reset your password" is a link only while reset works. */
export function wrongCredentialsParts(resetEnabled: boolean): { before: string; link: string | null; after: string } {
  return resetEnabled
    ? { before: "That email and password don't match. Check for a typo, or ", link: "reset your password", after: "." }
    : { before: "That email and password don't match. Check for a typo.", link: null, after: "" };
}

export type LoginAlert = { kind: "credentials" } | { kind: "text"; text: string };

/** BUG-08's lockout sentence from the BE ("Too many failed attempts for this account. Try again in N minutes."). */
const LOCKOUT = /^Too many failed attempts/;
/** The copy for a 429 that is not the account lockout (the IP limiter) when no wait is known, as on the consent page. */
export const TOO_MANY_REQUESTS = TOO_MANY_ATTEMPTS;

/**
 * What the login alert says for a failed `/api/auth/login`. 401 is the board's wrong-credentials sentence
 * (an unknown account is the same 401, BUG-08). A 429 shows the BE's lockout sentence, or the IP limiter's
 * fixed copy; with `Retry-After` (UX-01) either one says how long to wait ("Try again in 40 seconds.").
 * Anything else keeps today's text: the server's message, or "Login failed".
 */
export function loginAlertFor(status: number, message: unknown, retryAfterSeconds?: number | null): LoginAlert {
  if (status === 401) return { kind: "credentials" };
  const text = typeof message === "string" && message.trim() ? message : null;
  if (status === 429) {
    const lockout = text && LOCKOUT.test(text) ? text : null;
    return { kind: "text", text: rateLimitMessage(lockout, retryAfterSeconds) ?? lockout ?? TOO_MANY_REQUESTS };
  }
  return { kind: "text", text: text ?? "Login failed" };
}

/** The `/api/auth/login` body: the "Remember me" box goes through as `rememberMe`, as before R2. */
export function loginRequestBody(values: { usernameOrEmail: string; password: string; rememberMe: boolean }) {
  return { usernameOrEmail: values.usernameOrEmail, password: values.password, rememberMe: values.rememberMe === true };
}

/* ------------------------------------------------------------------ signup */

/** The signup fields, in order. The username stays after "Your name" (deviation from board 06). */
export const SIGNUP_FIELDS = ["fullname", "username", "email", "password"] as const;

export type PasswordHint = { tone: "neutral" | "error" | "success"; text: string } | null;

/**
 * The live password hint (board 06: "11 characters. Long enough."). Valid → the success line. Too short or
 * missing a number → today's rule text: a neutral hint while typing, an error once the field was left or the
 * form submitted. Empty and untouched → nothing.
 */
export function passwordHint(value: string, showErrors: boolean): PasswordHint {
  try {
    signUpSchema.validateSyncAt("password", { password: value });
    return { tone: "success", text: `${value.length} characters. Long enough.` };
  } catch (e) {
    const text = e instanceof Error ? e.message : "Password is required";
    if (!value) return showErrors ? { tone: "error", text } : null;
    return { tone: showErrors ? "error" : "neutral", text };
  }
}

/** The signup rule's error text for a new password, or null (R2's live hint, shown as an error). */
export function signupPasswordError(password: string): string | null {
  const hint = passwordHint(password, true);
  return hint && hint.tone === "error" ? hint.text : null;
}

/** Board 06's small print shows only with real Terms and Privacy links (plan 54 §0.3). */
export function showTermsLine(links: { terms: string; privacy: string } | null): boolean {
  return links !== null;
}
