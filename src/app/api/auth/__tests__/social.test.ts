import { NextRequest } from "next/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { POST as start } from "../social/start/route";
import { POST as callback } from "../social/callback/route";

/** FEAT-04b/04d: the two social BFF routes. The backend is a fetch mock. */
const fetchMock = vi.fn();
const TOKENS = { access_token: "a.b.c", refresh_token: "r.s.t", access_expires_in: 900, refresh_expires_in: 86400 };
const STATE = "s".repeat(43);

const post = (path: string, body: unknown, cookie?: string, extra: Record<string, string> = {}) =>
  new NextRequest(`http://localhost:3000${path}`, {
    method: "POST",
    body: JSON.stringify(body),
    headers: {
      "content-type": "application/json",
      "sec-fetch-site": "same-origin",
      ...(cookie ? { cookie } : {}),
      ...extra,
    },
  });
const backendSays = (status: number, body: unknown) =>
  fetchMock.mockResolvedValueOnce(new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } }));
const cookies = (res: Response) => res.headers.getSetCookie();
const cookieNamed = (res: Response, name: string) => cookies(res).find((c) => c.startsWith(`${name}=`));

beforeEach(() => {
  vi.stubGlobal("fetch", fetchMock);
  vi.stubEnv("NEXT_PUBLIC_API_URL", "https://api.test/api");
  vi.spyOn(console, "error").mockImplementation(() => undefined);
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
  fetchMock.mockReset();
});

describe("POST /api/auth/social/start", () => {
  it("login: asks the public BE route, keeps the state in an httpOnly cookie, answers only the URL", async () => {
    backendSays(200, { status: "success", data: { url: "https://accounts.google.com/o/oauth2/v2/auth?x=1", state: STATE } });
    const res = await start(post("/api/auth/social/start", { provider: "google", mode: "login", rememberMe: true }));
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ status: "success", data: { url: "https://accounts.google.com/o/oauth2/v2/auth?x=1" } });
    expect(fetchMock.mock.calls[0][0]).toBe("https://api.test/api/auth/social/google/start");
    expect(JSON.parse(fetchMock.mock.calls[0][1].body)).toEqual({ rememberMe: true });
    const c = cookieNamed(res, "gid_social")!;
    expect(c).toContain(`gid_social=login.google.${STATE}`);
    expect(c).toMatch(/HttpOnly/i);
    expect(c).toMatch(/Path=\/api\/auth\/social/);
    expect(c).toMatch(/Max-Age=600/);
    expect(c).toMatch(/SameSite=lax/i);
  });

  it("link: sends the access token to the Settings route; no token is TOKEN_MISSING", async () => {
    backendSays(200, { status: "success", data: { url: "https://discord.com/oauth2/authorize?x=1", state: STATE } });
    const res = await start(post("/api/auth/social/start", { provider: "discord", mode: "link" }, undefined, { authorization: "Bearer tok" }));
    expect(res.status).toBe(200);
    expect(fetchMock.mock.calls[0][0]).toBe("https://api.test/api/users/me/identities/discord/start");
    expect(fetchMock.mock.calls[0][1].headers.Authorization).toBe("Bearer tok");
    expect(cookieNamed(res, "gid_social")).toContain(`gid_social=link.discord.${STATE}`);

    const none = await start(post("/api/auth/social/start", { provider: "discord", mode: "link" }));
    expect(none.status).toBe(401);
    expect((await none.json()).code).toBe("TOKEN_MISSING");
  });

  it("login keeps a consent-page next in its own cookie; anything else is dropped", async () => {
    const next = "/oauth/authorize?client_id=gid_cli_x&state=y";
    backendSays(200, { status: "success", data: { url: "https://accounts.google.com/o/oauth2/v2/auth", state: STATE } });
    const kept = await start(post("/api/auth/social/start", { provider: "google", mode: "login", next }));
    expect(cookieNamed(kept, "gid_social_next")).toContain(`gid_social_next=${encodeURIComponent(next)}`);
    expect(cookieNamed(kept, "gid_social_next")).toMatch(/HttpOnly/i);
    backendSays(200, { status: "success", data: { url: "https://accounts.google.com/o/oauth2/v2/auth", state: STATE } });
    const dropped = await start(post("/api/auth/social/start", { provider: "google", mode: "login", next: "https://evil.example/" }));
    expect(cookieNamed(dropped, "gid_social_next")).toMatch(/Max-Age=0/);
  });

  it("delete: the token goes to the BE's delete start route", async () => {
    backendSays(200, { status: "success", data: { url: "https://accounts.google.com/o/oauth2/v2/auth", state: STATE } });
    const res = await start(post("/api/auth/social/start", { provider: "google", mode: "delete" }, "access_token=tok"));
    expect(res.status).toBe(200);
    expect(fetchMock.mock.calls[0][0]).toBe("https://api.test/api/users/me/delete/google/start");
    expect(fetchMock.mock.calls[0][1].headers.Authorization).toBe("Bearer tok");
    expect(cookieNamed(res, "gid_social")).toContain(`gid_social=delete.google.${STATE}`);
  });

  it("refuses an unknown provider, a cross-site call, and a URL that is not the provider's", async () => {
    expect((await start(post("/api/auth/social/start", { provider: "github", mode: "login" }))).status).toBe(400);
    const cross = post("/api/auth/social/start", { provider: "google", mode: "login" }, undefined, { "sec-fetch-site": "cross-site" });
    expect((await start(cross)).status).toBe(403);
    backendSays(200, { status: "success", data: { url: "https://evil.example/auth", state: STATE } });
    const bad = await start(post("/api/auth/social/start", { provider: "google", mode: "login" }));
    expect(bad.status).toBe(502);
    expect(cookieNamed(bad, "gid_social")).toBeUndefined();
  });
});

describe("POST /api/auth/social/callback", () => {
  const cookie = (mode = "login", provider = "google") => `gid_social=${mode}.${provider}.${STATE}`;

  it("login: a matching state signs in (session cookies, cookie cleared), the tokens stay server-side", async () => {
    backendSays(200, { status: "success", data: { ...TOKENS, appearance: { theme: null, appTheme: null }, outcome: "created" } });
    const res = await callback(post("/api/auth/social/callback", { provider: "google", code: "4/abc", state: STATE }, cookie()));
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ success: true, mode: "login", href: "/dashboard" });
    expect(fetchMock.mock.calls[0][0]).toBe("https://api.test/api/auth/social/google/callback");
    expect(JSON.parse(fetchMock.mock.calls[0][1].body)).toEqual({ code: "4/abc", state: STATE });
    expect(cookieNamed(res, "access_token")).toContain("access_token=a.b.c");
    expect(cookieNamed(res, "refresh_token")).toMatch(/HttpOnly/i);
    expect(cookieNamed(res, "gid_social")).toMatch(/Max-Age=0/);
  });

  it("a state that is not this browser's is refused before the BE is asked", async () => {
    const res = await callback(post("/api/auth/social/callback", { provider: "google", code: "c", state: "other" }, cookie()));
    expect(res.status).toBe(400);
    expect(fetchMock).not.toHaveBeenCalled();
    // The real pending sign-in is not burned.
    expect(cookieNamed(res, "gid_social")).toBeUndefined();
    const noCookie = await callback(post("/api/auth/social/callback", { provider: "google", code: "c", state: STATE }));
    expect(noCookie.status).toBe(400);
    const wrongProvider = await callback(post("/api/auth/social/callback", { provider: "discord", code: "c", state: STATE }, cookie()));
    expect(wrongProvider.status).toBe(400);
  });

  it("passes the BE's own message through; anything else is fixed copy", async () => {
    const inUse =
      "An account already uses this email. Sign in with your password, then connect this sign-in option in Settings.";
    backendSays(409, { statusCode: 409, message: inUse });
    const res = await callback(post("/api/auth/social/callback", { provider: "google", code: "c", state: STATE }, cookie()));
    expect(res.status).toBe(409);
    expect(await res.json()).toEqual({ success: false, mode: "login", message: inUse });
    backendSays(500, { message: 'relation "users" does not exist' });
    const odd = await callback(post("/api/auth/social/callback", { provider: "google", code: "c", state: STATE }, cookie()));
    expect((await odd.json()).message).toBe("We couldn't reach the sign-in service. Please try again.");
  });

  it("link: uses the access token cookie and goes back to Settings", async () => {
    backendSays(200, { status: "success", message: "Connected.", data: { provider: "discord", email: "a@b.c" } });
    const res = await callback(
      post("/api/auth/social/callback", { provider: "discord", code: "c", state: STATE }, `${cookie("link", "discord")}; access_token=tok`)
    );
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ success: true, mode: "link", href: "/profileSettings?connected=discord#settings-connected" });
    expect(fetchMock.mock.calls[0][0]).toBe("https://api.test/api/users/me/identities/discord/callback");
    expect(fetchMock.mock.calls[0][1].headers.Authorization).toBe("Bearer tok");
    expect(cookieNamed(res, "access_token")).toBeUndefined();
  });

  it("login goes back to the kept consent page, checked again", async () => {
    backendSays(200, { status: "success", data: { ...TOKENS, outcome: "signedIn" } });
    const next = "/oauth/authorize?client_id=gid_cli_x";
    const res = await callback(
      post("/api/auth/social/callback", { provider: "google", code: "c", state: STATE }, `${cookie()}; gid_social_next=${encodeURIComponent(next)}`)
    );
    expect((await res.json()).href).toBe(next);
    expect(cookieNamed(res, "gid_social_next")).toMatch(/Max-Age=0/);
    backendSays(200, { status: "success", data: { ...TOKENS, outcome: "signedIn" } });
    const forged = await callback(
      post("/api/auth/social/callback", { provider: "google", code: "c", state: STATE }, `${cookie()}; gid_social_next=%2F%2Fevil.example`)
    );
    expect((await forged.json()).href).toBe("/dashboard");
  });

  it("delete: the BE deletes, the session cookies are cleared, and the browser goes home", async () => {
    backendSays(200, { status: "success", data: { deletedAt: "2026-12-24T07:00:00.000Z", purgeAfter: "2027-01-23T07:00:00.000Z" } });
    const res = await callback(
      post("/api/auth/social/callback", { provider: "google", code: "c", state: STATE }, `${cookie("delete")}; access_token=tok`)
    );
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ success: true, mode: "delete", href: "/" });
    expect(fetchMock.mock.calls[0][0]).toBe("https://api.test/api/users/me/delete/google");
    expect(cookieNamed(res, "access_token")).toMatch(/Max-Age=0/);
    expect(cookieNamed(res, "refresh_token")).toMatch(/Max-Age=0/);
  });

  it("link with an expired token keeps the state cookie (the BE guard used nothing)", async () => {
    backendSays(401, { statusCode: 401, code: "TOKEN_INVALID", message: "Unauthorized" });
    const res = await callback(
      post("/api/auth/social/callback", { provider: "discord", code: "c", state: STATE }, `${cookie("link", "discord")}; access_token=old`)
    );
    expect(res.status).toBe(401);
    expect(cookieNamed(res, "gid_social")).toBeUndefined();
  });
});
