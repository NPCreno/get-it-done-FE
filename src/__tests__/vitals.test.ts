import { NextRequest } from "next/server";
import { beforeAll, describe, expect, it, vi } from "vitest";
import { pageShape, parseVital, vitalLine, VITALS_PATH } from "../lib/vitals";
import { POST } from "../app/api/vitals/route";

/** PERF-03: Core Web Vitals beacons and the `[vitals]` log line. */
const beacon = (over: Record<string, unknown> = {}) =>
  JSON.stringify({ name: "LCP", value: 1234.56, rating: "good", nav: "navigate", page: "/dashboard", ...over });

describe("PERF-03 vitals parsing", () => {
  it("keeps the metric, a rounded value, the rating, the route shape and the navigation type", () => {
    expect(parseVital(beacon())).toEqual({ name: "LCP", value: 1235, rating: "good", page: "/dashboard", nav: "navigate" });
    expect(parseVital(beacon({ name: "CLS", value: 0.12345 }))?.value).toBe(0.123);
  });

  it("refuses anything that isn't a known metric", () => {
    for (const bad of ["", "nope", "[]", beacon({ name: "FID" }), beacon({ value: -1 }), beacon({ value: "9" }), beacon({ rating: "great" })]) {
      expect(parseVital(bad), bad).toBeNull();
    }
  });

  it("logs the route, never an id or a query string", () => {
    expect(pageShape("/projects/123")).toBe("/projects/:id");
    expect(pageShape("/projects/3f2c9a7e-1b2c-4d5e-8f90-123456789abc?tab=done#x")).toBe("/projects/:id");
    expect(pageShape("/updates/v1.9.0")).toBe("/updates/v1.9.0");
    expect(pageShape("https://evil.test/x")).toBe("-");
    expect(pageShape(undefined)).toBe("-");
    expect(pageShape("/a b<script>")).toBe("/abscript");
  });

  it("writes one line", () => {
    expect(vitalLine(parseVital(beacon({ nav: "weird" }))!)).toBe("[vitals] LCP=1235 good page=/dashboard nav=-");
  });
});

describe("PERF-03 /api/vitals", () => {
  const post = (body: string) =>
    new NextRequest(`https://site.test${VITALS_PATH}`, { method: "POST", body, headers: { "content-length": String(body.length) } });

  it("logs a good beacon and answers 204", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const res = await POST(post(beacon()));
    expect(res.status).toBe(204);
    expect(warn).toHaveBeenCalledWith("[vitals] LCP=1235 good page=/dashboard nav=navigate");
    warn.mockRestore();
  });

  it("ignores junk and oversized bodies, still 204", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    expect((await POST(post("junk"))).status).toBe(204);
    expect((await POST(post(beacon({ page: `/${"a".repeat(3000)}` })))).status).toBe(204);
    expect(warn).not.toHaveBeenCalled();
    warn.mockRestore();
  });
});

describe("PERF-03 proxy", () => {
  let proxy: (req: NextRequest) => Promise<Response>;
  beforeAll(async () => {
    vi.stubEnv("JWT_SECRET", "test-secret-for-perf03-vitals");
    ({ proxy } = await import("../proxy"));
  });

  it("lets beacons in signed out", async () => {
    const res = await proxy(new NextRequest(`https://site.test${VITALS_PATH}`, { method: "POST" }));
    expect(res.status).toBe(200);
    expect(res.headers.get("location")).toBeNull();
  });
});
