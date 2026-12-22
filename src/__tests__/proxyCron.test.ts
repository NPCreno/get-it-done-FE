import { beforeAll, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

/** OPS-11: Vercel Cron has no session, so /api/cron/* skips the proxy's login logic (the route checks its secret). */
let proxy: (req: NextRequest) => Promise<Response>;

beforeAll(async () => {
  vi.stubEnv("JWT_SECRET", "test-secret-for-ops11-proxy");
  ({ proxy } = await import("../proxy"));
});

const request = (path: string) => new NextRequest(new URL(path, "https://example.test"));

describe("OPS-11: cron routes in the proxy", () => {
  it("/api/cron/upload-sweep passes through without a session (no redirect, no cookie change)", async () => {
    const res = await proxy(request("/api/cron/upload-sweep"));
    expect(res.headers.get("x-middleware-next")).toBe("1");
    expect(res.headers.get("location")).toBeNull();
    expect(res.headers.get("set-cookie")).toBeNull();
  });

  it("a look-alike path is still protected", async () => {
    const res = await proxy(request("/api/cronjobs"));
    expect(res.headers.get("location")).toContain("/login");
  });
});
