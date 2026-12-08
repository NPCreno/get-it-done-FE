import { SignJWT } from "jose";
import { NextRequest } from "next/server";
import { beforeAll, describe, expect, it, vi } from "vitest";

/**
 * DEV-01c (plan 60 decision 3, HC-Build §1): `/developer` and its case studies are open to everyone. A signed-in
 * visitor is not redirected, a signed-out one is not sent to /login, and no cookie is touched, even with an
 * expired or missing access token.
 */
const SECRET = "test-secret-for-dev01-portfolio";
let middleware: (req: NextRequest) => Promise<Response>;
let token: string;
let expired: string;

beforeAll(async () => {
  vi.stubEnv("JWT_SECRET", SECRET);
  ({ proxy: middleware } = await import("../proxy"));
  const key = new TextEncoder().encode(SECRET);
  token = await new SignJWT({ sub: "1" }).setProtectedHeader({ alg: "HS256" }).setIssuedAt().setExpirationTime("15m").sign(key);
  expired = await new SignJWT({ sub: "1" }).setProtectedHeader({ alg: "HS256" }).setIssuedAt(1).setExpirationTime(2).sign(key);
});

function request(path: string, cookie?: string) {
  const headers = new Headers();
  if (cookie) headers.set("cookie", cookie);
  return new NextRequest(new URL(path, "https://example.test"), { headers });
}

const isNext = (res: Response) => res.headers.get("x-middleware-next") === "1";

describe("DEV-01c: /developer in the middleware", () => {
  const paths = ["/developer", "/developer/", "/developer/projects/stash-it", "/developer/projects/get-it-done", "/developer/projects/not-a-project"];

  it.each(paths)("%s is open signed in, signed out and with an expired token; no redirect, no cookie change", async (path) => {
    for (const cookie of [`access_token=${token}; refresh_token=r`, undefined, `access_token=${expired}; refresh_token=r`]) {
      const res = await middleware(request(path, cookie));
      expect(isNext(res)).toBe(true);
      expect(res.headers.get("location")).toBeNull();
      expect(res.headers.get("set-cookie")).toBeNull();
    }
  });

  it("a look-alike path is still protected", async () => {
    for (const path of ["/developers", "/developer-old"]) {
      const res = await middleware(request(path));
      expect(new URL(res.headers.get("location")!).pathname).toBe("/login");
    }
  });
});
