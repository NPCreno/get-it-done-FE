/**
 * FEAT-04b/04d: sign in with Google or Discord (BE FEAT-04a); FEAT-04c Facebook. Pure rules and copy, shared by the BFF routes, the
 * sign-in buttons, the callback page and Settings. The BE decides which providers are on
 * (`GET /auth/social/providers`); nothing here turns one on.
 */

import { safeNext } from "./safeNext";

/**
 * The BE's `API_CONTRACT.social` values this app needs (copied, so the whole contract JSON stays out of the
 * client bundle; `socialSignIn.test.ts` compares them with the vendored `api-contract.json`).
 */
export const SOCIAL = {
  callbackPath: "/auth/callback",
  stateMinutes: 10,
  labels: { google: "Google", discord: "Discord", facebook: "Facebook" },
  messages: {
    unknownProvider: "That sign-in option isn't available.",
    stateInvalid: "This sign-in has expired. Please try again.",
    providerFailed: "We couldn't reach the sign-in service. Please try again.",
    emailUnverified: "That account has no confirmed email, so we can't make a Get It Done account with it.",
    emailMissing: "That account didn't share an email, so we can't make a Get It Done account with it. Sign up with your email, then connect it in Settings.",
    emailInUse: "An account already uses this email. Sign in with your password, then connect this sign-in option in Settings.",
    identityTaken: "That account is already connected to another Get It Done account.",
    providerAlreadyLinked: "You already connected an account for this sign-in option. Disconnect it first.",
    linked: "Connected.",
    unlinked: "Disconnected.",
    lastSignIn: "This is your only way to sign in. Set a password first (Settings, Password), then disconnect it.",
    wrongAccount: "This sign-in was started by another account.",
    wrongIdentity: "That isn't the account connected to this Get It Done account.",
  },
} as const;

export type SocialProvider = "google" | "discord" | "facebook";
/** login: sign in; link: connect in Settings; delete: prove the account to delete it (no password). */
export type SocialMode = "login" | "link" | "delete";

export const isSocialMode = (v: unknown): v is SocialMode => v === "login" || v === "link" || v === "delete";

export const SOCIAL_PROVIDERS: readonly SocialProvider[] = ["google", "discord", "facebook"];

export function isSocialProvider(v: unknown): v is SocialProvider {
  return v === "google" || v === "discord" || v === "facebook";
}

export const providerLabel = (p: SocialProvider): string => SOCIAL.labels[p];

/** Where the provider sends the browser back: `/auth/callback/<provider>` (an `openRoutes` entry). */
export const SOCIAL_CALLBACK_PATH = SOCIAL.callbackPath;

/**
 * The httpOnly cookie the start route sets and the callback route checks: `<mode>.<provider>.<state>`. It binds
 * the provider's answer to the browser that started the sign-in (a link someone else made fails).
 */
export const SOCIAL_STATE_COOKIE = "gid_social";
export const SOCIAL_STATE_COOKIE_PATH = "/api/auth/social";
export const SOCIAL_STATE_MAX_AGE = SOCIAL.stateMinutes * 60;

const STATE_RE = /^[A-Za-z0-9_-]{1,64}$/;

export function stateCookieValue(mode: SocialMode, provider: SocialProvider, state: string): string {
  return `${mode}.${provider}.${state}`;
}

export function parseStateCookie(
  v: string | undefined | null
): { mode: SocialMode; provider: SocialProvider; state: string } | null {
  if (!v) return null;
  const [mode, provider, state, ...rest] = v.split(".");
  if (rest.length > 0) return null;
  if (!isSocialMode(mode) || !isSocialProvider(provider) || !STATE_RE.test(state ?? "")) return null;
  return { mode, provider, state };
}

/** The provider URLs the start route may send the browser to (defense in depth: the BE builds them). */
const PROVIDER_ORIGINS: Record<SocialProvider, string> = {
  google: "https://accounts.google.com",
  discord: "https://discord.com",
  facebook: "https://www.facebook.com",
};

export function isProviderUrl(provider: SocialProvider, url: unknown): url is string {
  if (typeof url !== "string") return false;
  try {
    return new URL(url).origin === PROVIDER_ORIGINS[provider];
  } catch {
    return false;
  }
}

export const SOCIAL_COPY = {
  continueWith: (p: SocialProvider) => `Continue with ${providerLabel(p)}`,
  or: "or",
  startFailed: "We couldn't start that sign-in. Please try again.",
  signingIn: "Signing you in…",
  connecting: "Connecting your account…",
  cancelled: "Sign-in was cancelled.",
  failedTitle: "We couldn't sign you in",
  linkFailedTitle: "We couldn't connect that account",
  incomplete: "This sign-in link isn't complete. Please start again.",
  backToLogin: "Back to sign in",
  backToSettings: "Back to Settings",
  tryAgain: "Try again",
  linkSignedOut: "Your session ended. Sign in again, then try once more from Settings.",
  deleteFailedTitle: "We couldn't delete your account",
} as const;

/** The BE's own sentences that may be shown as they are; anything else becomes fixed copy. */
const SHOWN = new Set<string>(Object.values(SOCIAL.messages));

export function socialErrorText(status: number, message: unknown): string {
  if (typeof message === "string" && SHOWN.has(message)) return message;
  if (status === 429) return "Too many tries. Wait a few minutes and try again.";
  if (status === 0 || status >= 500) return SOCIAL.messages.providerFailed;
  return SOCIAL.messages.stateInvalid;
}

/**
 * After a successful callback: a sign-in goes to the validated `next` (only the OAuth consent page, FEAT-07d)
 * or the dashboard; a connection to Settings with the "connected" notice; a deleted account to the home page.
 */
export function socialDoneHref(mode: SocialMode, provider: SocialProvider, next?: string | null): string {
  if (mode === "link") return `/profileSettings?connected=${provider}#${CONNECTED_SECTION_ID}`;
  if (mode === "delete") return "/";
  return safeNext(next);
}

export const socialBackHref = (mode: SocialMode | null): string => (mode === null || mode === "login" ? "/login" : "/profileSettings");

/**
 * The login `next` the start route keeps for the callback (httpOnly, like the state): only a value `safeNext`
 * accepts is stored, and it is checked again when read.
 */
export const SOCIAL_NEXT_COOKIE = "gid_social_next";

export const CONNECTED_SECTION_ID = "settings-connected";

export const CONNECTED_COPY = {
  title: "Connected accounts",
  description: "Sign in with Google, Discord or Facebook as well as your password.",
  connect: "Connect",
  disconnect: "Disconnect",
  notConnected: "Not connected",
  connectedOn: (email: string | null, at: string) => {
    const date = new Date(at);
    const day = Number.isNaN(date.getTime())
      ? ""
      : date.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
    return [email, day ? `connected ${day}` : ""].filter(Boolean).join(" · ");
  },
  connectedToast: (p: SocialProvider) => `${providerLabel(p)} is connected. You can use it to sign in.`,
  disconnectedToast: (p: SocialProvider) => `${providerLabel(p)} is disconnected.`,
  loadFailed: "Couldn't load your connected accounts.",
  noPassword: "You don't have a password yet. Set one under Password before you disconnect your only sign-in.",
} as const;

export type CallbackParams =
  | { kind: "ok"; code: string; state: string }
  | { kind: "cancelled" }
  | { kind: "incomplete" };

/**
 * Reads the provider's answer from the address bar once and removes it (`history.replaceState`), so the code
 * is not kept in history or sent on as a referrer. `error=` (the person said no) is "cancelled".
 */
export function readCallbackParams(w: Pick<Window, "location" | "history">): CallbackParams {
  const q = new URLSearchParams(w.location.search);
  const code = q.get("code");
  const state = q.get("state");
  const error = q.get("error");
  if (w.location.search) w.history.replaceState(null, "", w.location.pathname);
  if (error) return { kind: "cancelled" };
  if (!code || !state) return { kind: "incomplete" };
  return { kind: "ok", code, state };
}

/** FEAT-04a follow-up: an account made with Google, Discord or Facebook has no password until it sets one. */
export const PASSWORDLESS_COPY = {
  passwordDescription: "You sign in with Google, Discord or Facebook and have no password yet.",
  setPassword: "Email me a link to set one",
  linkSent: "Check your email for a link to set your password.",
  deleteIntro: "You don't have a password, so confirm by signing in with the account connected here.",
  deleteWith: (p: SocialProvider) => `Delete with ${providerLabel(p)}`,
  noProvider: "Set a password first (Settings, Password), then delete your account with it.",
} as const;
