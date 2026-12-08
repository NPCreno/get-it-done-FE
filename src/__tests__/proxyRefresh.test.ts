import { SignJWT } from "jose";
import { NextRequest } from "next/server";
import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("../app/api/auth/session", async (importOriginal) => {
  const real = await importOriginal<typeof import("../app/api/auth/session")>();
  return { ...real, refreshWithBackend: vi.fn() };
});

import { refreshWithBackend } from "../app/api/auth/session";

/**
 * NEXT-16 (plan 61 §2): the proxy's silent refresh, through the real `proxy` and real HS256 tokens. The backend
 * call is the only stub, so this covers "a refresh after the access token expires keeps the session" where the
 * local stack has no backend.
 */
const SECRET = "test-secret-for-next16-proxy";
let proxy: (req: NextRequest) => Promise<Response>;
let expired: string;
let expiringSoon: string;

beforeAll(async () => {
  vi.stubEnv("JWT_SECRET", SECRET);
  ({ proxy } = await import("../proxy"));
  const key = new TextEncoder().encode(SECRET);
  expired = await new SignJWT({ sub: "1" }).setProtectedHeader({ alg: "HS256" }).setIssuedAt(1).setExpirationTime(2).sign(key);
  expiringSoon = await new SignJWT({ sub: "1" }).setProtectedHeader({ alg: "HS256" }).setIssuedAt().setExpirationTime("30s").sign(key);
});

beforeEach(() => vi.mocked(refreshWithBackend).mockReset());

function request(path: string, cookie: string) {
  return new NextRequest(new URL(path, "https://example.test"), { headers: new Headers({ cookie }) });
}

const isNext = (res: Response) => res.headers.get("x-middleware-next") === "1";
const setCookieNames = (res: Response) => res.headers.getSetCookie().map((c) => c.split("=")[0]);
const tokens = { accessToken: "new-access", refreshToken: "new-refresh", accessExpiresIn: 900, refreshExpiresIn: 604800 };

describe("NEXT-16: the proxy keeps the session across an expired access token", () => {
  it("an expired access token with a refresh cookie continues with new cookies", async () => {
    vi.mocked(refreshWithBackend).mockResolvedValue({ kind: "ok", tokens });
    const res = await proxy(request("/dashboard", `access_token=${expired}; refresh_token=r1`));
    expect(isNext(res)).toBe(true);
    expect(res.headers.get("location")).toBeNull();
    expect(setCookieNames(res)).toEqual(expect.arrayContaining(["access_token", "refresh_token"]));
    expect(vi.mocked(refreshWithBackend)).toHaveBeenCalledWith("r1", expect.any(String));
  });

  it("no access cookie but a refresh cookie also refreshes and continues", async () => {
    vi.mocked(refreshWithBackend).mockResolvedValue({ kind: "ok", tokens });
    const res = await proxy(request("/projects", "refresh_token=r1"));
    expect(isNext(res)).toBe(true);
    expect(setCookieNames(res)).toEqual(expect.arrayContaining(["access_token", "refresh_token"]));
  });

  it("a token about to expire is refreshed ahead of time, but not for a prefetch", async () => {
    vi.mocked(refreshWithBackend).mockResolvedValue({ kind: "ok", tokens });
    const res = await proxy(request("/month", `access_token=${expiringSoon}; refresh_token=r1`));
    expect(isNext(res)).toBe(true);
    expect(setCookieNames(res)).toEqual(expect.arrayContaining(["access_token", "refresh_token"]));

    vi.mocked(refreshWithBackend).mockClear();
    const prefetch = new NextRequest(new URL("/month", "https://example.test"), {
      headers: new Headers({ cookie: `access_token=${expiringSoon}; refresh_token=r1`, "next-router-prefetch": "1" }),
    });
    expect(isNext(await proxy(prefetch))).toBe(true);
    expect(vi.mocked(refreshWithBackend)).not.toHaveBeenCalled();
  });

  it("a backend that is waking leaves the cookies alone; a rejected refresh goes to /login", async () => {
    vi.mocked(refreshWithBackend).mockResolvedValue({ kind: "unavailable" });
    const waking = await proxy(request("/dashboard", `access_token=${expired}; refresh_token=r1`));
    expect(isNext(waking)).toBe(true);
    expect(waking.headers.getSetCookie()).toEqual([]);

    vi.mocked(refreshWithBackend).mockResolvedValue({ kind: "invalid" });
    const rejected = await proxy(request("/dashboard", `access_token=${expired}; refresh_token=r1`));
    expect(rejected.status).toBe(307);
    expect(new URL(rejected.headers.get("location")!).pathname).toBe("/login");
  });
});
