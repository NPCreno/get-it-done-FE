import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

const SECRET = "cron-secret-0123456789";

function req(auth?: string) {
  const headers = new Headers();
  if (auth) headers.set("authorization", auth);
  return new NextRequest(new URL("/api/cron/analytics-rollup", "https://example.test"), { headers });
}

let fetchMock: ReturnType<typeof vi.fn>;
const backendSays = (body: unknown, status = 200) =>
  fetchMock.mockImplementation(async () => new Response(JSON.stringify(body), { status }));

beforeEach(() => {
  vi.stubEnv("CRON_SECRET", SECRET);
  vi.stubEnv("INTERNAL_API_SECRET", "internal");
  vi.stubEnv("NEXT_PUBLIC_API_URL", "https://api.example.test/api");
  fetchMock = vi.fn();
  vi.stubGlobal("fetch", fetchMock);
  backendSays({ status: "success", data: { days: 3 } });
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.clearAllMocks();
});

const run = async (r: NextRequest) => {
  const { GET } = await import("../route");
  const res = await GET(r);
  return { status: res.status, body: await res.json() };
};

describe("analytics rollup cron (ANL-01)", () => {
  it("is a 404 without the cron secret, with a wrong one, or when none is set", async () => {
    expect((await run(req())).status).toBe(404);
    expect((await run(req(`Bearer ${SECRET}x`))).status).toBe(404);
    vi.stubEnv("CRON_SECRET", "");
    expect((await run(req("Bearer "))).status).toBe(404);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("asks the BE to roll up with the internal secret and passes the count on", async () => {
    const r = await run(req(`Bearer ${SECRET}`));
    expect(r).toEqual({ status: 200, body: { status: "success", data: { days: 3 } } });
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe("https://api.example.test/api/internal/analytics/rollup");
    expect(init.method).toBe("POST");
    expect(init.headers["X-Internal-Secret"]).toBe("internal");
  });

  it("is a 502 when the BE fails or answers something else, and 503 without the internal secret", async () => {
    backendSays({ status: "error" }, 403);
    expect((await run(req(`Bearer ${SECRET}`))).status).toBe(502);
    fetchMock.mockRejectedValue(new Error("down"));
    expect((await run(req(`Bearer ${SECRET}`))).status).toBe(502);
    vi.stubEnv("INTERNAL_API_SECRET", "");
    expect((await run(req(`Bearer ${SECRET}`))).status).toBe(503);
  });
});
