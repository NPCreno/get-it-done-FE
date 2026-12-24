import { SignJWT } from "jose";
import { describe, expect, it, vi } from "vitest";
import { hydrate, QueryClient } from "@tanstack/react-query";
import { prefetchSignedIn, verifiedUserId } from "../serverPrefetch";
import { qk } from "../keys";
import userSet from "@/app/contracts/__fixtures__/user-set.json";
import preferences from "@/app/contracts/__fixtures__/preferences.json";

/** PERF-01: the signed-in layout's server prefetch of the profile and the preferences. */
const SECRET = "test-secret-for-perf01-prefetch";
const API = "https://be.test/api";
const USER = userSet.user_id;

const tokenFor = (secret = SECRET, userId = USER) =>
  new SignJWT({ user: { user_id: userId } })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime("15m")
    .sign(new TextEncoder().encode(secret));

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });

/** A backend that answers the two reads (or fails one of them). */
function backend(over: { profile?: () => Response | Promise<Response>; prefs?: () => Response | Promise<Response> } = {}) {
  return vi.fn(async (url: string, init: RequestInit) => {
    expect(init.method ?? "GET").toBe("GET");
    if (url === `${API}/user/get/${USER}`) return over.profile ? over.profile() : json(userSet);
    if (url === `${API}/users/me/preferences`) return over.prefs ? over.prefs() : json(preferences);
    return json({ message: "no" }, 404);
  });
}

const cacheOf = (state: NonNullable<Awaited<ReturnType<typeof prefetchSignedIn>>>) => {
  const qc = new QueryClient();
  hydrate(qc, state);
  return qc;
};

describe("PERF-01 server prefetch", () => {
  it("hands the profile and the preferences to the query cache under the browser's keys", async () => {
    const fetcher = backend();
    const state = await prefetchSignedIn(await tokenFor(), { apiUrl: API, jwtSecret: SECRET, fetcher });
    expect(state).not.toBeNull();
    const qc = cacheOf(state!);
    expect(qc.getQueryData(qk.profile(USER))).toMatchObject({ user_id: USER, username: userSet.username });
    expect(qc.getQueryData(qk.preferences(USER))).toEqual(preferences.data);
  });

  it("sends the token as a Bearer header and never caches", async () => {
    const fetcher = backend();
    const token = await tokenFor();
    await prefetchSignedIn(token, { apiUrl: `${API}/`, jwtSecret: SECRET, fetcher });
    expect(fetcher).toHaveBeenCalledTimes(2);
    for (const [, init] of fetcher.mock.calls) {
      expect((init.headers as Record<string, string>).Authorization).toBe(`Bearer ${token}`);
      expect(init.cache).toBe("no-store");
    }
  });

  it("prefetches nothing without a token, with a forged one, or with no API URL", async () => {
    const fetcher = backend();
    expect(await prefetchSignedIn(undefined, { apiUrl: API, jwtSecret: SECRET, fetcher })).toBeNull();
    expect(await prefetchSignedIn(await tokenFor("another-secret"), { apiUrl: API, jwtSecret: SECRET, fetcher })).toBeNull();
    expect(await prefetchSignedIn(await tokenFor(), { apiUrl: undefined, jwtSecret: SECRET, fetcher })).toBeNull();
    expect(await prefetchSignedIn(await tokenFor(), { apiUrl: API, jwtSecret: undefined, fetcher })).toBeNull();
    expect(fetcher).not.toHaveBeenCalled();
  });

  it("keeps the read that worked when the other fails or breaks the contract", async () => {
    const fetcher = backend({ prefs: () => json({ status: "error", message: "nope" }), profile: () => json({ id: "x" }) });
    expect(await prefetchSignedIn(await tokenFor(), { apiUrl: API, jwtSecret: SECRET, fetcher })).toBeNull();

    const half = backend({ prefs: () => json({ message: "Unauthorized" }, 401) });
    const state = await prefetchSignedIn(await tokenFor(), { apiUrl: API, jwtSecret: SECRET, fetcher: half });
    const qc = cacheOf(state!);
    expect(qc.getQueryData(qk.profile(USER))).toBeDefined();
    expect(qc.getQueryData(qk.preferences(USER))).toBeUndefined();
  });

  it("gives up on a slow backend instead of holding the page", async () => {
    const hang = (_url: string, init: RequestInit) =>
      new Promise<Response>((_, reject) => init.signal?.addEventListener("abort", () => reject(new Error("aborted"))));
    const started = Date.now();
    const state = await prefetchSignedIn(await tokenFor(), { apiUrl: API, jwtSecret: SECRET, fetcher: hang, timeoutMs: 50 });
    expect(state).toBeNull();
    expect(Date.now() - started).toBeLessThan(1_000);
  });

  it("never throws on a network failure", async () => {
    const fetcher = vi.fn(async () => {
      throw new TypeError("fetch failed");
    });
    await expect(prefetchSignedIn(await tokenFor(), { apiUrl: API, jwtSecret: SECRET, fetcher })).resolves.toBeNull();
  });

  it("verifiedUserId reads the user only from a token that verifies", async () => {
    expect(await verifiedUserId(await tokenFor(), SECRET)).toBe(USER);
    expect(await verifiedUserId(await tokenFor("x-other"), SECRET)).toBeUndefined();
    expect(await verifiedUserId("not.a.jwt", SECRET)).toBeUndefined();
  });
});
