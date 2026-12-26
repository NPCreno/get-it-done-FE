import { dehydrate, QueryClient, type DehydratedState } from "@tanstack/react-query";
import { jwtVerify } from "jose";
import type { ZodType } from "zod";
import { NotificationPreferencesSchema, UserSchema } from "@/app/contracts/responses";
import { preferencesPath } from "@/app/api/paths";
import { tokenUserId } from "@/lib/sessionUser";
import { qk } from "./keys";

/**
 * PERF-01: the signed-in pages' stable reads (the profile and the preferences: name, appearance, Legacy or
 * Bulletin) are fetched on the server, next to the backend (both in Singapore, OPS-10), and handed to the browser's
 * query cache with the HTML. Before, the browser loaded the page's JavaScript, then asked the backend for both, and
 * Today held its loader until the preferences came back.
 *
 * This only ever helps: no token, a token that won't verify, a slow or failing backend, or a response that doesn't
 * match the contract all mean "prefetch nothing", and the browser fetches as it always did. The backend is never
 * waited on for longer than `PREFETCH_TIMEOUT_MS` (a cold Render start takes far longer).
 */
export const PREFETCH_TIMEOUT_MS = 1_200;

type Fetcher = (url: string, init: RequestInit) => Promise<Response>;

export interface PrefetchDeps {
  apiUrl: string | undefined;
  jwtSecret: string | undefined;
  fetcher?: Fetcher;
  timeoutMs?: number;
}

/** The token's user, when the token verifies (the proxy checked it too; this is the server's own check). */
export async function verifiedUserId(token: string | undefined, secret: string | undefined): Promise<string | undefined> {
  if (!token || !secret) return undefined;
  try {
    await jwtVerify(token, new TextEncoder().encode(secret), { algorithms: ["HS256"] });
  } catch {
    return undefined;
  }
  return tokenUserId(token);
}

/** One backend read: `envelope` unwraps `{ status: "success", data }`, `raw` takes the body as is. */
async function read<T>(
  fetcher: Fetcher,
  url: string,
  token: string,
  schema: ZodType<T>,
  shape: "envelope" | "raw",
  signal: AbortSignal
): Promise<T | undefined> {
  try {
    const res = await fetcher(url, {
      headers: { Authorization: `Bearer ${token}`, Accept: "application/json" },
      cache: "no-store",
      signal,
    });
    if (!res.ok) return undefined;
    const json: unknown = await res.json();
    const body =
      shape === "envelope"
        ? json && typeof json === "object" && (json as { status?: unknown }).status === "success"
          ? (json as { data?: unknown }).data
          : undefined
        : json;
    const parsed = schema.safeParse(body);
    return parsed.success ? parsed.data : undefined;
  } catch {
    return undefined;
  }
}

/** The dehydrated cache for a signed-in page, or null when there is nothing to hand over. */
export async function prefetchSignedIn(token: string | undefined, deps: PrefetchDeps): Promise<DehydratedState | null> {
  const { apiUrl, jwtSecret, fetcher = fetch, timeoutMs = PREFETCH_TIMEOUT_MS } = deps;
  if (!apiUrl || !/^https?:\/\//.test(apiUrl)) return null;
  const userId = await verifiedUserId(token, jwtSecret);
  if (!userId || !token) return null;

  const base = apiUrl.replace(/\/+$/, "");
  const signal = AbortSignal.timeout(timeoutMs);
  const [profile, preferences] = await Promise.all([
    read(fetcher, `${base}/user/get/${encodeURIComponent(userId)}`, token, UserSchema, "raw", signal),
    read(fetcher, `${base}${preferencesPath()}`, token, NotificationPreferencesSchema, "envelope", signal),
  ]);
  if (!profile && !preferences) return null;

  const client = new QueryClient();
  if (profile) client.setQueryData(qk.profile(userId), profile);
  if (preferences) client.setQueryData(qk.preferences(userId), preferences);
  return dehydrate(client);
}
