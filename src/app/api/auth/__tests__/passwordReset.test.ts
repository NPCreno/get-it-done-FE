import { NextRequest } from "next/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { BACKEND_COLD_START_MS } from "../session";
import * as requestRoute from "../password-reset/request/route";
import * as confirmRoute from "../password-reset/confirm/route";
import { buildResetConfirmPayload, buildResetRequestPayload, toResetResponse } from "../password-reset/payload";
import {
  EMAIL_STATUS_OFF_TTL_MS,
  EMAIL_STATUS_TIMEOUT_MS,
  EMAIL_STATUS_TTL_MS,
  emailEnabledFrom,
  readEmailResetEnabled,
  resetEmailStatusCache,
} from "../password-reset/status";

/** FEAT-02 (plan 69b §1): the BFF routes `/api/auth/password-reset/request` and `/confirm`, and the status read. */
const fetchMock = vi.fn();
const EMAIL = "rence@example.test";
const TOKEN = "Q2hvb3NlIGEgbmV3IHBhc3N3b3JkIHBsZWFzZQ_-x";
const PASSWORD = "lemontree42";
const SENT = "If an account uses that email, a reset link is on its way.";
const OFF = "Email reset isn't available right now.";
const BAD_LINK = "This reset link is invalid or has expired. Ask for a new one.";
const WAIT = "Too many requests. Wait a few minutes and try again.";

const post = (path: string, body: unknown, headers: Record<string, string> = {}) =>
  new NextRequest(`http://localhost:3000${path}`, {
    method: "POST",
    body: typeof body === "string" ? body : JSON.stringify(body),
    headers: { "content-type": "application/json", ...headers },
  });
const postRequest = (body: unknown, headers?: Record<string, string>) =>
  requestRoute.POST(post("/api/auth/password-reset/request", body, headers));
const postConfirm = (body: unknown, headers?: Record<string, string>) =>
  confirmRoute.POST(post("/api/auth/password-reset/confirm", body, headers));

const json = (body: unknown, status: number, headers: Record<string, string> = {}) =>
  new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json", ...headers } });

let logs: ReturnType<typeof vi.spyOn>[] = [];
beforeEach(() => {
  vi.stubGlobal("fetch", fetchMock);
  vi.stubEnv("NEXT_PUBLIC_API_URL", "https://api.test/api");
  vi.stubEnv("INTERNAL_API_SECRET", "internal-test-secret");
  vi.stubEnv("TRUSTED_PROXY", "vercel");
  resetEmailStatusCache();
  logs = (["log", "info", "warn", "error", "debug"] as const).map((k) => vi.spyOn(console, k).mockImplementation(() => undefined));
});
afterEach(() => {
  // No log line may carry the email, the token or the password.
  for (const spy of logs) {
    const text = JSON.stringify(spy.mock.calls);
    expect(text).not.toContain(EMAIL);
    expect(text).not.toContain(TOKEN.slice(0, 12));
    expect(text).not.toContain(PASSWORD);
  }
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
  fetchMock.mockReset();
});

describe("POST /api/auth/password-reset/request", () => {
  it("waits out a cold start like the other auth routes", () => {
    expect(requestRoute.maxDuration).toBe(60);
    expect(confirmRoute.maxDuration).toBe(60);
  });

  it("forwards only the email to BE /auth/password-reset/request with the attested client IP", async () => {
    const timeout = vi.spyOn(AbortSignal, "timeout");
    fetchMock.mockResolvedValueOnce(json({ status: "success", message: SENT }, 202));
    const res = await postRequest({ email: ` ${EMAIL} `, user_id: "someone-else" }, { "x-real-ip": "203.0.113.7" });
    expect(res.status).toBe(202);
    expect(await res.json()).toEqual({ status: "success", message: SENT });

    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe("https://api.test/api/auth/password-reset/request");
    expect(init.method).toBe("POST");
    expect(JSON.parse(init.body)).toEqual({ email: EMAIL });
    expect(init.headers["X-Internal-Secret"]).toBe("internal-test-secret");
    expect(init.headers["X-Client-IP"]).toBe("203.0.113.7");
    expect(timeout).toHaveBeenCalledWith(BACKEND_COLD_START_MS);
  });

  it("an invalid body never reaches the backend", async () => {
    for (const bad of [{ email: "not-an-email" }, { email: "" }, {}, "not json", { email: `${"a".repeat(250)}@x.io` }]) {
      expect((await postRequest(bad)).status).toBe(400);
    }
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("passes a 503 (email off) and a 429 with Retry-After through", async () => {
    fetchMock.mockResolvedValueOnce(json({ statusCode: 503, message: OFF }, 503));
    const off = await postRequest({ email: EMAIL });
    expect(off.status).toBe(503);
    expect(await off.json()).toEqual({ status: "error", message: OFF });

    fetchMock.mockResolvedValueOnce(json({ statusCode: 429, message: WAIT }, 429, { "retry-after": "600" }));
    const limited = await postRequest({ email: EMAIL });
    expect(limited.status).toBe(429);
    expect(limited.headers.get("retry-after")).toBe("600");
    expect(await limited.json()).toEqual({ status: "error", message: WAIT });
  });

  it("an unreachable or malformed backend is a 502 with fixed copy", async () => {
    fetchMock.mockRejectedValueOnce(new TypeError("fetch failed"));
    const down = await postRequest({ email: EMAIL });
    expect(down.status).toBe(502);
    expect((await down.json()).message).toBe("Couldn't send the link. Try again in a minute.");
    fetchMock.mockResolvedValueOnce(new Response("<html>", { status: 202 }));
    expect((await postRequest({ email: EMAIL })).status).toBe(502);
  });
});

describe("POST /api/auth/password-reset/confirm", () => {
  it("forwards only the token and the new password, attested", async () => {
    fetchMock.mockResolvedValueOnce(json({ status: "success", data: {} }, 200));
    const res = await postConfirm({ token: TOKEN, newPassword: PASSWORD, email: EMAIL }, { "x-real-ip": "203.0.113.7" });
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ status: "success", data: {} });
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe("https://api.test/api/auth/password-reset/confirm");
    expect(JSON.parse(init.body)).toEqual({ token: TOKEN, newPassword: PASSWORD });
    expect(init.headers["X-Client-IP"]).toBe("203.0.113.7");
  });

  it("an invalid token or a weak password never reaches the backend", async () => {
    for (const bad of [
      { token: "", newPassword: PASSWORD },
      { token: "a".repeat(65), newPassword: PASSWORD },
      { token: "has spaces in it", newPassword: PASSWORD },
      { token: "abc+/=", newPassword: PASSWORD },
      { token: TOKEN, newPassword: "short" },
      { token: TOKEN },
    ]) {
      expect((await postConfirm(bad)).status).toBe(400);
    }
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("passes the BE's 400 sentence and the 429 through", async () => {
    fetchMock.mockResolvedValueOnce(json({ statusCode: 400, message: BAD_LINK, error: "Bad Request" }, 400));
    const bad = await postConfirm({ token: TOKEN, newPassword: PASSWORD });
    expect(bad.status).toBe(400);
    expect(await bad.json()).toEqual({ status: "error", message: BAD_LINK });

    fetchMock.mockResolvedValueOnce(json({ statusCode: 429, message: WAIT }, 429, { "retry-after": "60" }));
    const limited = await postConfirm({ token: TOKEN, newPassword: PASSWORD });
    expect(limited.status).toBe(429);
    expect(limited.headers.get("retry-after")).toBe("60");
  });

  it("a 2xx that isn't a success envelope is a 502", async () => {
    fetchMock.mockResolvedValueOnce(json({ ok: true }, 200));
    const res = await postConfirm({ token: TOKEN, newPassword: PASSWORD });
    expect(res.status).toBe(502);
    expect((await res.json()).message).toBe("Couldn't save your password. Try again in a minute.");
  });
});

describe("payload helpers", () => {
  it("keep only the contract fields", () => {
    expect(buildResetRequestPayload({ email: EMAIL, extra: 1 })).toEqual({ email: EMAIL });
    expect(buildResetConfirmPayload({ token: TOKEN, newPassword: PASSWORD, extra: 1 })).toEqual({ token: TOKEN, newPassword: PASSWORD });
    expect(buildResetRequestPayload(null)).toBeNull();
    expect(buildResetConfirmPayload("x")).toBeNull();
  });

  it("toResetResponse keeps only status, message and the confirm route's empty data", () => {
    expect(toResetResponse({ status: "success", message: SENT, data: { userId: "x" } }, true, false)).toEqual({ status: "success", message: SENT });
    expect(toResetResponse({ status: "success", data: { userId: "x" } }, true, true)).toEqual({ status: "success", data: {} });
    expect(toResetResponse({ message: ["a"] }, false, true)).toEqual({ status: "error" });
    expect(toResetResponse(null, false, false)).toEqual({ status: "error" });
    expect(toResetResponse(null, true, false)).toBeNull();
    expect(toResetResponse({ status: "error" }, true, false)).toBeNull();
  });
});

describe("emailEnabled (the forgot page's server read)", () => {
  const on = () => json({ status: "success", data: { emailEnabled: true } }, 200);
  const off = () => json({ status: "success", data: { emailEnabled: false } }, 200);

  it("reads BE GET /auth/password-reset without the Next data cache, with a short timeout", async () => {
    const timeout = vi.spyOn(AbortSignal, "timeout");
    fetchMock.mockResolvedValueOnce(on());
    expect(await readEmailResetEnabled()).toBe(true);
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe("https://api.test/api/auth/password-reset");
    expect(init.method ?? "GET").toBe("GET");
    expect(init.cache).toBe("no-store");
    expect(timeout).toHaveBeenCalledWith(EMAIL_STATUS_TIMEOUT_MS);
  });

  it("keeps a reachable answer for 60 s", async () => {
    const t0 = Date.now();
    fetchMock.mockResolvedValueOnce(on());
    expect(await readEmailResetEnabled(t0)).toBe(true);
    fetchMock.mockResolvedValueOnce(off());
    expect(await readEmailResetEnabled(t0 + EMAIL_STATUS_TTL_MS - 1_000)).toBe(true);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(await readEmailResetEnabled(t0 + EMAIL_STATUS_TTL_MS + 1_000)).toBe(false);
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it("an unreachable, failing or malformed BE means email is off, kept for 10 s only", async () => {
    const t0 = Date.now();
    fetchMock.mockRejectedValueOnce(new DOMException("timed out", "TimeoutError"));
    expect(await readEmailResetEnabled(t0)).toBe(false);
    fetchMock.mockResolvedValueOnce(on());
    expect(await readEmailResetEnabled(t0 + 5_000)).toBe(false);
    expect(await readEmailResetEnabled(t0 + EMAIL_STATUS_OFF_TTL_MS + 1_000)).toBe(true);

    for (const bad of [json({ statusCode: 404 }, 404), json({ status: "success", data: {} }, 200), new Response("<html>", { status: 200 }), json({ status: "error", data: { emailEnabled: true } }, 200)]) {
      resetEmailStatusCache();
      fetchMock.mockResolvedValueOnce(bad);
      expect(await readEmailResetEnabled()).toBe(false);
    }
  });

  it("one request at a time", async () => {
    let release: (r: Response) => void = () => undefined;
    fetchMock.mockReturnValueOnce(new Promise<Response>((r) => (release = r)));
    const a = readEmailResetEnabled();
    const b = readEmailResetEnabled();
    release(on());
    expect(await Promise.all([a, b])).toEqual([true, true]);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("no API URL means off, with no request", async () => {
    vi.stubEnv("NEXT_PUBLIC_API_URL", "");
    expect(await readEmailResetEnabled()).toBe(false);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("emailEnabledFrom reads only a success envelope's boolean", () => {
    expect(emailEnabledFrom({ status: "success", data: { emailEnabled: true } })).toBe(true);
    expect(emailEnabledFrom({ status: "success", data: { emailEnabled: "true" } })).toBe(false);
    expect(emailEnabledFrom({ emailEnabled: true })).toBe(false);
    expect(emailEnabledFrom(null)).toBe(false);
  });
});
