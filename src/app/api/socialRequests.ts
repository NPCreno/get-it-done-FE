import { apiClient } from "@/lib/apiClient";
import { browserStore, storedTags } from "@/lib/signupRef";
import { isSocialMode, type SocialMode, type SocialProvider } from "@/lib/socialSignIn";
import { IdentitiesSchema, SocialProvidersSchema, SocialStartedSchema } from "../contracts/responses";
import { identitiesPath, identityPath, socialProvidersPath } from "./paths";

// FEAT-04b/04d sign in with Google or Discord. No code, state or token passes through these helpers: the BFF
// routes keep the state in an httpOnly cookie and set the session cookies themselves.

type Opts = { signal?: AbortSignal };

/** UX-03: the start may be the first request after Render's free instance fell asleep. */
const COLD_START_TIMEOUT_MS = 60_000;

/** The providers the BE has keys for (public). Empty or failed: the buttons stay hidden. */
export const getSocialProviders = (opts?: Opts) =>
  apiClient(socialProvidersPath(), {
    auth: false,
    schema: SocialProvidersSchema,
    signal: opts?.signal,
    timeoutMs: COLD_START_TIMEOUT_MS,
    fallbackError: "Couldn't load the sign-in options",
  });

/**
 * Starts a sign-in (signed out; `next` is the login page's own, kept only when it is the consent page), a
 * connection or a passwordless delete (Settings, the Bearer token); answers the provider's URL.
 */
export const startSocial = (provider: SocialProvider, mode: SocialMode, rememberMe = false, next?: string | null) =>
  apiClient("/api/auth/social/start", {
    method: "POST",
    sameOrigin: true,
    auth: mode !== "login",
    body: {
      provider,
      mode,
      rememberMe,
      ...(mode === "login" && next ? { next } : {}),
      // ANL-01: where the visitor came from, counted only if this sign-in makes a new account.
      ...(mode === "login" ? storedTags(browserStore()) : {}),
    },
    schema: SocialStartedSchema,
    timeoutMs: COLD_START_TIMEOUT_MS,
    fallbackError: "We couldn't start that sign-in. Please try again.",
  });

export const getIdentities = (opts?: Opts) =>
  apiClient(identitiesPath(), {
    schema: IdentitiesSchema,
    signal: opts?.signal,
    fallbackError: "Couldn't load your connected accounts.",
  });

/** Idempotent; answers the list after the change. The last sign-in of an account with no password is a 400. */
export const removeIdentity = (provider: SocialProvider) =>
  apiClient(identityPath(provider), {
    method: "DELETE",
    schema: IdentitiesSchema,
    fallbackError: "Couldn't disconnect that account.",
  });

export interface SocialFinish {
  ok: boolean;
  status: number;
  mode: SocialMode | null;
  href?: string;
  message?: string;
}

/**
 * The callback page's post. Plain `fetch`, not `apiClient`: signed out there is no token to send (the route reads
 * the cookies), and a failed refresh must not send the visitor to /login before they see the message.
 */
export async function finishSocial(provider: SocialProvider, code: string, state: string): Promise<SocialFinish> {
  try {
    const res = await fetch("/api/auth/social/callback", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      credentials: "same-origin",
      cache: "no-store",
      body: JSON.stringify({ provider, code, state }),
      signal: AbortSignal.timeout(COLD_START_TIMEOUT_MS),
    });
    const body = (await res.json().catch(() => ({}))) as {
      success?: unknown;
      mode?: unknown;
      href?: unknown;
      message?: unknown;
    };
    const mode = isSocialMode(body.mode) ? body.mode : null;
    return {
      ok: res.ok && body.success === true && typeof body.href === "string",
      status: res.status,
      mode,
      href: typeof body.href === "string" ? body.href : undefined,
      message: typeof body.message === "string" ? body.message : undefined,
    };
  } catch {
    return { ok: false, status: 0, mode: null };
  }
}
