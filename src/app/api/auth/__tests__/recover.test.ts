import { NextRequest } from "next/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { BACKEND_COLD_START_MS } from "../session";
import * as recover from "../recover/route";
import { buildRecoverPayload, toRecoverResponse } from "../recover/payload";

/** FEAT-12 (plan 68b §1): the BFF route `/api/auth/recover`, built like signup. */
const fetchMock = vi.fn();
const BODY = { identifier: " rence ", code: "7K3M-Q9TD-2WXA-H5RB", newPassword: "lemontree42" };
const NO_MATCH = "That username or email and recovery code don't match.";
const WAIT = "Too many tries. Wait 15 minutes and try again.";

const post = (body: unknown, headers: Record<string, string> = {}) =>
  new NextRequest("http://localhost:3000/api/auth/recover", {
    method: "POST",
    body: typeof body === "string" ? body : JSON.stringify(body),
    headers: { "content-type": "application/json", ...headers },
  });

const json = (body: unknown, status: number, headers: Record<string, string> = {}) =>
  new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json", ...headers } });

let logs: ReturnType<typeof vi.spyOn>[] = [];
beforeEach(() => {
  vi.stubGlobal("fetch", fetchMock);
  vi.stubEnv("NEXT_PUBLIC_API_URL", "https://api.test/api");
  vi.stubEnv("INTERNAL_API_SECRET", "internal-test-secret");
  vi.stubEnv("TRUSTED_PROXY", "vercel");
  logs = (["log", "info", "warn", "error", "debug"] as const).map((k) => vi.spyOn(console, k).mockImplementation(() => undefined));
});
afterEach(() => {
  // No log line may carry the code or the password.
  for (const spy of logs) {
    const text = JSON.stringify(spy.mock.calls);
    expect(text).not.toContain("7K3M");
    expect(text).not.toContain("lemontree42");
  }
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
  fetchMock.mockReset();
});

describe("POST /api/auth/recover", () => {
  it("waits out a cold start like the other auth routes", () => {
    expect(recover.maxDuration).toBe(60);
  });

  it("forwards only the three fields to BE /auth/recover with the attested client IP", async () => {
    const timeout = vi.spyOn(AbortSignal, "timeout");
    fetchMock.mockResolvedValueOnce(json({ status: "success", message: "ok", data: { remaining: 9 } }, 200));
    const res = await recover.POST(post({ ...BODY, user_id: "someone-else", role: "admin" }, { "x-real-ip": "203.0.113.7" }));
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ status: "success", message: "ok", data: { remaining: 9 } });

    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe("https://api.test/api/auth/recover");
    expect(init.method).toBe("POST");
    expect(JSON.parse(init.body)).toEqual({ identifier: "rence", code: "7K3M-Q9TD-2WXA-H5RB", newPassword: "lemontree42" });
    expect(init.headers["X-Internal-Secret"]).toBe("internal-test-secret");
    expect(init.headers["X-Client-IP"]).toBe("203.0.113.7");
    expect(timeout).toHaveBeenCalledWith(BACKEND_COLD_START_MS);
  });

  it("an invalid body never reaches the backend", async () => {
    for (const bad of [{ ...BODY, newPassword: "short" }, { ...BODY, code: "" }, { identifier: "rence" }, "not json"]) {
      const res = await recover.POST(post(bad));
      expect(res.status).toBe(400);
    }
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("passes the BE's 400 sentence through", async () => {
    fetchMock.mockResolvedValueOnce(json({ statusCode: 400, message: NO_MATCH }, 400));
    const res = await recover.POST(post(BODY));
    expect(res.status).toBe(400);
    expect(await res.json()).toEqual({ status: "error", message: NO_MATCH });
  });

  it("passes the 429 wait message and Retry-After through", async () => {
    fetchMock.mockResolvedValueOnce(json({ statusCode: 429, message: WAIT }, 429, { "retry-after": "900" }));
    const res = await recover.POST(post(BODY));
    expect(res.status).toBe(429);
    expect(res.headers.get("retry-after")).toBe("900");
    expect(await res.json()).toEqual({ status: "error", message: WAIT });
  });

  it("an unreachable or malformed backend is a 502 with fixed copy", async () => {
    fetchMock.mockRejectedValueOnce(new TypeError("fetch failed"));
    expect((await recover.POST(post(BODY))).status).toBe(502);
    fetchMock.mockResolvedValueOnce(json({ status: "success", data: {} }, 200));
    expect((await recover.POST(post(BODY))).status).toBe(502);
    fetchMock.mockResolvedValueOnce(new Response("<html>", { status: 200 }));
    expect((await recover.POST(post(BODY))).status).toBe(502);
  });
});

describe("recover payload helpers", () => {
  it("buildRecoverPayload keeps only the contract fields", () => {
    expect(buildRecoverPayload({ ...BODY, extra: 1 })).toEqual({ identifier: "rence", code: "7K3M-Q9TD-2WXA-H5RB", newPassword: "lemontree42" });
    expect(buildRecoverPayload(null)).toBeNull();
  });

  it("toRecoverResponse keeps only the envelope and `remaining`", () => {
    expect(toRecoverResponse({ status: "success", data: { remaining: 2, userId: "x" } }, true)).toEqual({ status: "success", data: { remaining: 2 } });
    expect(toRecoverResponse({ message: ["a"] }, false)).toEqual({ status: "error" });
    expect(toRecoverResponse({ status: "success", data: { remaining: -1 } }, true)).toBeNull();
    expect(toRecoverResponse(null, false)).toBeNull();
  });
});
