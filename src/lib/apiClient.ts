import type { ZodType } from "zod";
import { getAccessToken } from "@/app/utils/utils";
import { expireSession, refreshSession } from "./clientSession";
import { getActiveApiTransport, type ApiTransport } from "./apiTransport";
import { SLOW_MS, serverWake } from "./serverWake";
import { tokenUserId } from "./sessionUser";
import { parseRetryAfter, rateLimitMessage } from "./retryAfter";

export type ApiFailureKind =
  | "network"
  | "timeout"
  | "aborted"
  | "unauthorized" // session could not be restored; app is navigating to /login
  | "forbidden" // 403, or a 401 without a TOKEN_* code (ownership checks)
  | "http" // other non-2xx
  | "api" // 2xx envelope with status !== 'success'
  | "invalid_response" // contract violation
  | "invalid_request"; // our own payload failed its schema; nothing was sent

export type ApiSuccess<T> = { ok: true; status: number; data: T; message?: string };
export type ApiFailure = {
  ok: false;
  status: number;
  kind: ApiFailureKind;
  message: string;
  detail?: string;
  /** UX-01: a 429's `Retry-After`, in seconds, when the response had a usable one. */
  retryAfterSeconds?: number;
};
export type ApiResult<T> = ApiSuccess<T> | ApiFailure;

export interface ApiRequestOptions<T = unknown> {
  method?: "GET" | "POST" | "PUT" | "PATCH" | "DELETE";
  body?: unknown;
  query?: Record<string, string | number | undefined>;
  auth?: boolean; // default true
  /** Call a same-origin route handler (BFF) instead of the backend. */
  sameOrigin?: boolean;
  expect?: "envelope" | "raw" | "none"; // default 'envelope'
  allowEmpty?: boolean; // default false
  timeoutMs?: number; // default 15000
  signal?: AbortSignal;
  fallbackError: string; // endpoint-specific human message
  /** Validates the request body before sending; failure is `invalid_request`. */
  requestSchema?: ZodType;
  /** Validates the unwrapped response data; failure is `invalid_response`. */
  schema?: ZodType<T>;
  /**
   * Send only as this signed-in user: if the session now belongs to someone else (another tab signed in
   * as them, or a restore brought their token), nothing is sent and the call fails as forbidden.
   */
  asUser?: string;
}

const DEFAULT_TIMEOUT_MS = 15_000;
const REFRESH_FAILED_MESSAGE = "Could not refresh your session. Check your connection and try again.";
const SESSION_UNVERIFIED_MESSAGE = "Your session could not be verified. Please sign in again.";
export const SESSION_CHANGED_MESSAGE = "You're signed in as someone else now. Reload the page to continue.";

/** Tagged template: encodeURIComponent on every interpolated value. */
export function apiPath(strings: TemplateStringsArray, ...values: (string | number)[]): string {
  return strings.reduce(
    (acc, s, i) => acc + s + (i < values.length ? encodeURIComponent(String(values[i])) : ""),
    ""
  );
}

/** False for failures the user should not be told about. */
export function isUserFacing(f: ApiFailure): boolean {
  return f.kind !== "aborted" && f.kind !== "unauthorized";
}

/**
 * Copy for a LOAD error. Fixed, client-authored strings chosen by kind/status:
 * it never reads f.message or f.detail, so server text (SQL fragments, ids) cannot leak.
 */
export function describeLoadFailure(f: ApiFailure): string {
  switch (f.kind) {
    case "network":
      return "You seem to be offline, or the server can't be reached.";
    case "timeout":
      return "The server took too long to respond.";
    case "forbidden":
      return "You don't have access to this data.";
    case "unauthorized":
      return "Your session couldn't be verified. Please sign in again.";
    case "api":
    case "invalid_response":
      return "Something went wrong on our side.";
    case "http":
      return f.status >= 500 ? "Something went wrong on our side." : "The request couldn't be completed.";
    default:
      return "The request couldn't be completed.";
  }
}

export function describeFailure(f: ApiFailure): { title: string; description: string } {
  if (f.kind === "invalid_request") {
    return { title: "Please check the form", description: f.detail ?? f.message };
  }
  if (f.kind === "api") {
    return { title: f.message, description: f.detail ?? "Something Went Wrong" };
  }
  return { title: "Something Went Wrong", description: f.message };
}

const fail = (status: number, kind: ApiFailureKind, message: string, detail?: string): ApiFailure => ({
  ok: false,
  status,
  kind,
  message,
  ...(detail !== undefined ? { detail } : {}),
});

function composeSignals(timeoutMs: number, caller?: AbortSignal) {
  const controller = new AbortController();
  const state = { timedOut: false };
  if (caller?.aborted) {
    controller.abort();
    return { signal: controller.signal, state, preAborted: true, cleanup: () => {} };
  }
  const timer = setTimeout(() => {
    state.timedOut = true;
    controller.abort();
  }, timeoutMs);
  const onAbort = () => controller.abort();
  caller?.addEventListener("abort", onAbort, { once: true });
  return {
    signal: controller.signal,
    state,
    preAborted: false,
    cleanup: () => {
      clearTimeout(timer);
      caller?.removeEventListener("abort", onAbort);
    },
  };
}

function tryParse(text: string): unknown {
  try {
    return JSON.parse(text);
  } catch {
    return undefined;
  }
}

function asRecord(v: unknown): Record<string, unknown> | null {
  return typeof v === "object" && v !== null && !Array.isArray(v) ? (v as Record<string, unknown>) : null;
}

function errorMessage(json: unknown, fallback: string): string {
  const m = asRecord(json)?.message;
  if (typeof m === "string" && m) return m;
  if (Array.isArray(m) && m.length) return m.map(String).join("; ");
  return fallback;
}

/** Returns an ApiFailure when the session cannot be restored, otherwise null. */
async function restoreSession(stale: string | null): Promise<ApiFailure | null> {
  let outcome = await refreshSession(stale);
  if (outcome === "invalid") {
    const ended = await expireSession(stale);
    if (ended === "expired") return fail(401, "unauthorized", "Session expired");
    outcome = "refreshed";
  }
  if (outcome === "unavailable") return fail(0, "network", REFRESH_FAILED_MESSAGE);
  return null;
}

function interpretSuccess<T>(
  status: number,
  text: string,
  opts: ApiRequestOptions<T>
): ApiResult<T> {
  const expect = opts.expect ?? "envelope";
  if (expect === "none") return { ok: true, status, data: undefined as T };

  const empty = status === 204 || text.trim() === "";
  if (empty) {
    if (opts.allowEmpty) return { ok: true, status, data: undefined as T };
    return fail(status, "invalid_response", "Unexpected empty response");
  }

  const json = tryParse(text);
  if (json === undefined) return fail(status, "invalid_response", "Unexpected response from server");
  if (expect === "raw") return { ok: true, status, data: json as T };

  const env = asRecord(json);
  if (!env || typeof env.status !== "string") {
    return fail(status, "invalid_response", "Unexpected response from server");
  }
  const message = typeof env.message === "string" ? env.message : undefined;
  if (env.status === "success") {
    return { ok: true, status, data: env.data as T, ...(message !== undefined ? { message } : {}) };
  }
  let detail: string | undefined;
  if (typeof env.error === "string") detail = env.error;
  else if (typeof asRecord(env.error)?.message === "string") detail = asRecord(env.error)!.message as string;
  return fail(status, "api", message ?? opts.fallbackError, detail);
}

/** Validates the request body; failure is `invalid_request` and nothing is sent. */
function validateRequest<T>(path: string, opts: ApiRequestOptions<T>): { body: unknown } | ApiFailure {
  if (opts.requestSchema && opts.body !== undefined) {
    const parsed = opts.requestSchema.safeParse(opts.body);
    if (!parsed.success) {
      const first = parsed.error.issues[0];
      const where = first?.path.length ? `${first.path.join(".")}: ` : "";
      console.warn("[api] invalid_request", path.split("?")[0], parsed.error.issues.map((i) => i.path.join(".")));
      return fail(0, "invalid_request", "Request failed validation", `${where}${first?.message ?? "Invalid value"}`);
    }
    return { body: parsed.data };
  }
  return { body: opts.body };
}

/** status + text to ApiResult for everything except the TOKEN_* refresh-and-replay branch. */
function toResult<T>(
  status: number,
  text: string,
  opts: ApiRequestOptions<T>,
  method: string,
  pathForLog: string,
  retryAfter?: string | null
): ApiResult<T> {
  if (status >= 200 && status < 300) {
    let result = interpretSuccess<T>(status, text, opts);
    if (result.ok && opts.schema && (opts.expect ?? "envelope") !== "none") {
      const parsed = opts.schema.safeParse(result.data);
      if (!parsed.success) {
        // Paths only: never log response values.
        console.warn("[api]", method, pathForLog, status, "schema", parsed.error.issues.slice(0, 5).map((i) => i.path.join(".")));
        result = fail(status, "invalid_response", "Unexpected response from server");
      } else {
        result = { ...result, data: parsed.data };
      }
    }
    if (!result.ok) console.warn("[api]", method, pathForLog, status, result.kind);
    return result;
  }
  const kind: ApiFailureKind = status === 401 || status === 403 ? "forbidden" : "http";
  console.warn("[api]", method, pathForLog, status, kind);
  const message = errorMessage(tryParse(text), opts.fallbackError);
  if (status === 429) {
    // UX-01: say how long to wait. Without a usable Retry-After the server's sentence stays as it was.
    const seconds = parseRetryAfter(retryAfter);
    if (seconds !== null) {
      return { ...fail(status, kind, rateLimitMessage(message, seconds) ?? message), retryAfterSeconds: seconds };
    }
  }
  return fail(status, kind, message);
}

/** Runs the request through the installed transport. No token, no refresh, no fetch. */
async function executeViaTransport<T>(
  transport: ApiTransport,
  path: string,
  opts: ApiRequestOptions<T>
): Promise<ApiResult<T>> {
  const validated = validateRequest(path, opts);
  if ("ok" in validated) return validated;

  const method = opts.method ?? "GET";
  const timeoutMs = opts.timeoutMs ?? DEFAULT_TIMEOUT_MS;
  const pathForLog = path.split("?")[0];
  const composed = composeSignals(timeoutMs, opts.signal);
  if (composed.preAborted) return fail(0, "aborted", "Request aborted");

  let status: number;
  let text: string;
  try {
    const pending = transport({
      method,
      path,
      query: opts.query,
      body: validated.body,
      signal: composed.signal,
      timeoutMs,
    });
    // Race the composed signal so a transport that ignores it still times out / aborts,
    // and its late result is discarded.
    const out = await new Promise<{ status: number; text: string }>((resolve, reject) => {
      const onAbort = () => reject(new Error("aborted"));
      pending.then(resolve, reject).finally(() => composed.signal.removeEventListener("abort", onAbort));
      if (composed.signal.aborted) return onAbort();
      composed.signal.addEventListener("abort", onAbort, { once: true });
    });
    status = out.status;
    text = out.text;
  } catch {
    if (composed.state.timedOut) {
      console.warn("[api]", method, pathForLog, 0, "timeout");
      return fail(0, "timeout", "Request timed out");
    }
    if (opts.signal?.aborted) return fail(0, "aborted", "Request aborted");
    console.warn("[api]", method, pathForLog, 0, "network");
    return fail(0, "network", "Network error. Check your connection and try again.");
  } finally {
    composed.cleanup();
  }
  return toResult<T>(status, text, opts, method, pathForLog);
}

async function execute<T>(path: string, opts: ApiRequestOptions<T>, isRetry: boolean): Promise<ApiResult<T>> {
  const transport = getActiveApiTransport();
  if (transport) return executeViaTransport<T>(transport, path, opts);

  if (typeof window === "undefined") {
    console.error("[api] apiClient is browser-only");
    return fail(0, "network", "API client is browser-only");
  }
  const base = opts.sameOrigin ? "" : process.env.NEXT_PUBLIC_API_URL;
  if (base === undefined || (!opts.sameOrigin && !base)) return fail(0, "network", "API URL is not configured");

  const validated = validateRequest(path, opts);
  if ("ok" in validated) return validated;
  const requestBody = validated.body;

  const method = opts.method ?? "GET";
  const auth = opts.auth !== false;
  const timeoutMs = opts.timeoutMs ?? DEFAULT_TIMEOUT_MS;

  let token: string | null = null;
  if (auth) {
    token = getAccessToken();
    if (!token) {
      const failure = await restoreSession(null);
      if (failure) return failure;
      token = getAccessToken();
      if (!token) return fail(401, "unauthorized", "Session expired");
    }
    if (opts.asUser !== undefined && tokenUserId(token) !== opts.asUser) return fail(403, "forbidden", SESSION_CHANGED_MESSAGE);
  }

  const params = new URLSearchParams();
  for (const [k, v] of Object.entries(opts.query ?? {})) {
    if (v !== undefined) params.append(k, String(v));
  }
  const qs = params.toString();
  const url = base.replace(/\/+$/, "") + path + (qs ? `?${qs}` : "");
  const pathForLog = path.split("?")[0];

  const headers: Record<string, string> = {};
  const hasBody = requestBody !== undefined;
  if (hasBody) headers["Content-Type"] = "application/json";
  if (auth && token) headers["Authorization"] = `Bearer ${token}`;

  const composed = composeSignals(timeoutMs, opts.signal);
  if (composed.preAborted) return fail(0, "aborted", "Request aborted");

  // UX-03: a backend request still pending after SLOW_MS, or one that can't reach the server,
  // tells serverWake (banner + refetch on wake). Same-origin BFF calls report nothing here.
  const toBackend = !opts.sameOrigin;
  const startedAt = Date.now();
  const slowTimer = toBackend ? setTimeout(() => serverWake.reportSlow(startedAt), SLOW_MS) : undefined;

  let status: number;
  let text: string;
  let retryAfter: string | null = null;
  try {
    const res = await fetch(url, {
      method,
      headers,
      body: hasBody ? JSON.stringify(requestBody) : undefined,
      cache: "no-store",
      // The backend never gets cookies. A same-origin BFF route does: the middleware needs the
      // session cookies to let a protected route handler run (FEAT-07d /api/oauth/decision).
      credentials: opts.sameOrigin ? "same-origin" : "omit",
      signal: composed.signal,
    });
    status = res.status;
    // UX-01: cross-origin, the BE exposes Retry-After (CORS exposedHeaders); same-origin BFF routes pass it on.
    retryAfter = res.headers?.get?.("retry-after") ?? null;
    text = await res.text(); // body read inside the try so a stalled body also times out
  } catch {
    if (composed.state.timedOut) {
      console.warn("[api]", method, pathForLog, 0, "timeout");
      if (toBackend) serverWake.reportUnreachable();
      return fail(0, "timeout", "Request timed out");
    }
    if (opts.signal?.aborted) return fail(0, "aborted", "Request aborted");
    console.warn("[api]", method, pathForLog, 0, "network");
    if (toBackend) serverWake.reportUnreachable();
    return fail(0, "network", "Network error. Check your connection and try again.");
  } finally {
    clearTimeout(slowTimer);
    composed.cleanup();
  }

  if (status >= 200 && status < 300) return toResult<T>(status, text, opts, method, pathForLog);

  const json = tryParse(text);
  const code = asRecord(json)?.code;
  const isTokenFailure = status === 401 && (code === "TOKEN_INVALID" || code === "TOKEN_MISSING");

  if (isTokenFailure && auth) {
    if (isRetry) {
      // Systemic (e.g. secret mismatch): logging out would not help.
      console.warn("[api]", method, pathForLog, status, "http");
      return fail(401, "http", SESSION_UNVERIFIED_MESSAGE);
    }
    const failure = await restoreSession(token);
    if (failure) return failure;
    // Replaying is safe: a TOKEN_* 401 comes from the guard, before any side effect.
    return execute<T>(path, opts, true);
  }

  return toResult<T>(status, text, opts, method, pathForLog, retryAfter);
}

/** Never throws: only programming errors can reject. */
export function apiClient<T = unknown>(path: string, opts: ApiRequestOptions<T>): Promise<ApiResult<T>> {
  return execute<T>(path, opts, false);
}
