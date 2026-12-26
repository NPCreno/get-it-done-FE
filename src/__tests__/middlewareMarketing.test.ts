import { SignJWT } from "jose";
import { NextRequest } from "next/server";
import { beforeAll, describe, expect, it, vi } from "vitest";

/**
 * RD-6 §8.7: a signed-in visitor of `/` still goes to /dashboard, while `/pricing` (and the SEO
 * metadata routes) are open: no redirect and no cookie change, signed in or not.
 */
const SECRET = "test-secret-for-rd6-marketing";
let middleware: (req: NextRequest) => Promise<Response>;
let token: string;

beforeAll(async () => {
  vi.stubEnv("JWT_SECRET", SECRET);
  ({ proxy: middleware } = await import("../proxy"));
  token = await new SignJWT({ sub: "1" })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime("15m")
    .sign(new TextEncoder().encode(SECRET));
});

function request(path: string, signedIn: boolean) {
  const headers = new Headers();
  if (signedIn) headers.set("cookie", `access_token=${token}; refresh_token=r`);
  return new NextRequest(new URL(path, "https://example.test"), { headers });
}

const isNext = (res: Response) => res.headers.get("x-middleware-next") === "1";

describe("RD-6: the marketing routes in the middleware", () => {
  it("a signed-in visitor of / goes to /dashboard", async () => {
    const res = await middleware(request("/", true));
    expect(res.status).toBe(307);
    expect(new URL(res.headers.get("location")!).pathname).toBe("/dashboard");
  });

  it("a signed-out visitor of / sees the homepage", async () => {
    const res = await middleware(request("/", false));
    expect(isNext(res)).toBe(true);
    expect(res.headers.get("location")).toBeNull();
  });

  it.each(["/pricing", "/robots.txt", "/sitemap.xml", "/opengraph-image"])("%s is open signed in and out, cookies untouched", async (path) => {
    for (const signedIn of [true, false]) {
      const res = await middleware(request(path, signedIn));
      expect(isNext(res)).toBe(true);
      expect(res.headers.get("location")).toBeNull();
      expect(res.headers.get("set-cookie")).toBeNull();
    }
  });

  it("a protected route still sends a signed-out visitor to /login", async () => {
    const res = await middleware(request("/dashboard", false));
    expect(new URL(res.headers.get("location")!).pathname).toBe("/login");
  });
});

describe("FEAT-02: password reset by email link", () => {
  it("/reset-password opens signed out and signed in, with no redirect and no cookie change", async () => {
    for (const signedIn of [false, true]) {
      const res = await middleware(request("/reset-password", signedIn));
      expect(isNext(res)).toBe(true);
      expect(res.headers.get("location")).toBeNull();
      expect(res.headers.get("set-cookie")).toBeNull();
    }
  });

  it("/api/auth/password-reset/request and /confirm reach their handlers signed out", async () => {
    for (const path of ["/api/auth/password-reset/request", "/api/auth/password-reset/confirm"]) {
      const res = await middleware(new NextRequest(new URL(path, "https://example.test"), { method: "POST" }));
      expect(isNext(res)).toBe(true);
      expect(res.headers.get("location")).toBeNull();
      expect(res.headers.get("set-cookie")).toBeNull();
    }
  });
});

describe("FEAT-13: email verification link", () => {
  it("/verify-email opens signed out and signed in, with no redirect and no cookie change", async () => {
    for (const signedIn of [false, true]) {
      const res = await middleware(request("/verify-email", signedIn));
      expect(isNext(res)).toBe(true);
      expect(res.headers.get("location")).toBeNull();
      expect(res.headers.get("set-cookie")).toBeNull();
    }
  });

  it("/api/auth/verify-email reaches its handler signed out", async () => {
    const res = await middleware(new NextRequest(new URL("/api/auth/verify-email", "https://example.test"), { method: "POST" }));
    expect(isNext(res)).toBe(true);
    expect(res.headers.get("location")).toBeNull();
    expect(res.headers.get("set-cookie")).toBeNull();
  });
});

describe("FEAT-04b: sign in with Google or Discord", () => {
  it("/auth/callback/<provider> opens signed out and signed in, with no redirect and no cookie change", async () => {
    for (const signedIn of [false, true]) {
      const res = await middleware(request("/auth/callback/google?code=c&state=s", signedIn));
      expect(isNext(res)).toBe(true);
      expect(res.headers.get("location")).toBeNull();
      expect(res.headers.get("set-cookie")).toBeNull();
    }
  });

  it("/api/auth/social/start and /callback reach their handlers signed out", async () => {
    for (const path of ["/api/auth/social/start", "/api/auth/social/callback"]) {
      const res = await middleware(new NextRequest(new URL(path, "https://example.test"), { method: "POST" }));
      expect(isNext(res)).toBe(true);
      expect(res.headers.get("location")).toBeNull();
      expect(res.headers.get("set-cookie")).toBeNull();
    }
  });
});

describe("FEAT-12: password reset with a recovery code is public", () => {
  it("/forgot-password opens signed out; a signed-in visitor goes to /dashboard", async () => {
    const out = await middleware(request("/forgot-password", false));
    expect(isNext(out)).toBe(true);
    const signedIn = await middleware(request("/forgot-password", true));
    expect(new URL(signedIn.headers.get("location")!).pathname).toBe("/dashboard");
  });

  it("/api/auth/recover reaches its handler signed out, with no redirect and no cookie change", async () => {
    const res = await middleware(new NextRequest(new URL("/api/auth/recover", "https://example.test"), { method: "POST" }));
    expect(isNext(res)).toBe(true);
    expect(res.headers.get("location")).toBeNull();
    expect(res.headers.get("set-cookie")).toBeNull();
  });
});
