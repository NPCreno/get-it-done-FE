import { SignJWT } from "jose";
import { NextRequest } from "next/server";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";

/**
 * CMS-01 (plan 62 §1, §5): the proxy and the CMS routes, through the real `proxy` with a real HS256 token.
 * - /admin, /cms-api, /cms-preview skip the app's JWT logic when the CMS is on, and are 404 when it is off;
 * - /admin/create-first-user (and its API) is a 404 in production;
 * - a signed-in app user on / still goes to /dashboard, except in draft mode;
 * - /developer is still open.
 */
const SECRET = "test-secret-for-cms01-proxy";
let proxy: (req: NextRequest) => Promise<Response>;
let token: string;

beforeAll(async () => {
  vi.stubEnv("JWT_SECRET", SECRET);
  ({ proxy } = await import("../proxy"));
  token = await new SignJWT({ sub: "1" }).setProtectedHeader({ alg: "HS256" }).setIssuedAt().setExpirationTime("15m").sign(new TextEncoder().encode(SECRET));
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.stubEnv("JWT_SECRET", SECRET);
});

const cmsOn = () => {
  vi.stubEnv("DATABASE_URI_CMS", "postgres://localhost:5433/getitdone_cms");
  vi.stubEnv("PAYLOAD_SECRET", "s".repeat(40));
};
const cmsOff = () => {
  vi.stubEnv("DATABASE_URI_CMS", "");
  vi.stubEnv("PAYLOAD_SECRET", "");
};

function request(path: string, cookie?: string) {
  const headers = new Headers();
  if (cookie) headers.set("cookie", cookie);
  return new NextRequest(new URL(path, "https://example.test"), { headers });
}

const isNext = (res: Response) => res.headers.get("x-middleware-next") === "1";
const CMS_PATHS = ["/admin", "/admin/login", "/admin/globals/home", "/cms-api/users", "/cms-api/globals/home", "/cms-preview?path=/", "/cms-preview/exit"];

describe("CMS-01: the CMS routes in the proxy", () => {
  it.each(CMS_PATHS)("CMS on: %s skips the JWT logic (no redirect, no cookie change), signed in or out", async (path) => {
    cmsOn();
    for (const cookie of [undefined, `access_token=${token}; refresh_token=r`, "access_token=forged; refresh_token=r"]) {
      const res = await proxy(request(path, cookie));
      expect(isNext(res)).toBe(true);
      expect(res.headers.get("location")).toBeNull();
      expect(res.headers.get("set-cookie")).toBeNull();
    }
  });

  it.each(CMS_PATHS)("CMS off: %s is a 404", async (path) => {
    cmsOff();
    const res = await proxy(request(path));
    expect(res.status).toBe(404);
    expect(res.headers.get("location")).toBeNull();
  });

  it("a short PAYLOAD_SECRET means off: 404", async () => {
    vi.stubEnv("DATABASE_URI_CMS", "postgres://localhost:5433/getitdone_cms");
    vi.stubEnv("PAYLOAD_SECRET", "short");
    expect((await proxy(request("/admin"))).status).toBe(404);
  });

  it("production: creating the first editor through the admin or the API is always a 404", async () => {
    cmsOn();
    vi.stubEnv("NODE_ENV", "production");
    for (const path of ["/admin/create-first-user", "/admin/create-first-user/", "/cms-api/cms-users/first-register"]) {
      expect((await proxy(request(path))).status, path).toBe(404);
    }
    expect(isNext(await proxy(request("/admin/login")))).toBe(true);
  });

  it("development: the first-user page is Payload's (local setup only)", async () => {
    cmsOn();
    vi.stubEnv("NODE_ENV", "development");
    expect(isNext(await proxy(request("/admin/create-first-user")))).toBe(true);
  });

  it("look-alike paths stay protected", async () => {
    cmsOn();
    for (const path of ["/administrator", "/cms-apis", "/cms"]) {
      expect(new URL((await proxy(request(path))).headers.get("location")!).pathname, path).toBe("/login");
    }
  });
});

describe("CMS-01: / and draft mode", () => {
  it("a signed-in app user on / still goes to /dashboard", async () => {
    const res = await proxy(request("/", `access_token=${token}`));
    expect(new URL(res.headers.get("location")!).pathname).toBe("/dashboard");
  });

  it("except in draft mode (an editor previewing): / renders", async () => {
    const res = await proxy(request("/", `access_token=${token}; __prerender_bypass=abc`));
    expect(isNext(res)).toBe(true);
    expect(res.headers.get("location")).toBeNull();
  });

  it("draft mode changes nothing on /login", async () => {
    const res = await proxy(request("/login", `access_token=${token}; __prerender_bypass=abc`));
    expect(new URL(res.headers.get("location")!).pathname).toBe("/dashboard");
  });

  it("/developer is still open, CMS on or off", async () => {
    for (const toggle of [cmsOn, cmsOff]) {
      toggle();
      for (const cookie of [undefined, `access_token=${token}`]) expect(isNext(await proxy(request("/developer/projects/stash-it", cookie)))).toBe(true);
    }
  });
});
