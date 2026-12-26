import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { markFeedbackRead, readFeedback, readGrowth } from "../server";

const ADMIN = { collection: "cms-users", role: "admin" };
const EDITOR = { collection: "cms-users", role: "editor" };
let fetchMock: ReturnType<typeof vi.fn>;
const R = { from: "2026-12-20", to: "2026-12-26", days: 7 };
const growth = {
  range: R,
  previousRange: null,
  asOf: "2026-12-26T10:00:00.000Z",
  closedThrough: "2026-12-25",
  totals: { users: 3, usersAtStart: 1, verified: 1, verifiedRate: 0.333, signupsInRange: 2 },
  previousTotals: null,
  series: [{ date: "2026-12-26", signups: 2 }],
  previousSeries: null,
  methods: [{ method: "email", count: null, rate: null, verifiedRate: null, small: true }],
  sources: [{ ref: "other", count: null, rate: null, groups: 1 }],
  campaigns: [],
};

beforeEach(() => {
  vi.stubEnv("INTERNAL_API_SECRET", "internal");
  vi.stubEnv("NEXT_PUBLIC_API_URL", "https://api.example.test/api");
  fetchMock = vi.fn(async () => new Response(JSON.stringify({ status: "success", data: growth }), { status: 200 }));
  vi.stubGlobal("fetch", fetchMock);
  vi.spyOn(console, "error").mockImplementation(() => undefined);
});
afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("analytics reads (ANL-01)", () => {
  it("never calls the BE for anyone but a CMS admin", async () => {
    await expect(readGrowth(EDITOR, {})).rejects.toThrow(/admins only/);
    await expect(readGrowth(null, {})).rejects.toThrow(/admins only/);
    await expect(markFeedbackRead(EDITOR, "00000000-0000-4000-8000-000000000000")).rejects.toThrow(/admins only/);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("asks the BE with the internal secret and parses the answer", async () => {
    const r = await readGrowth(ADMIN, { days: "7", compare: "1", from: undefined });
    expect(r).toEqual({ ok: true, data: growth });
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe("https://api.example.test/api/internal/analytics/growth?days=7&compare=1");
    expect(init.headers["X-Internal-Secret"]).toBe("internal");
    expect(init.cache).toBe("no-store");
  });

  it("reports a missing secret, a failed or malformed answer with a short ref", async () => {
    vi.stubEnv("INTERNAL_API_SECRET", "");
    expect(await readGrowth(ADMIN, {})).toEqual({ ok: false, reason: "secret", ref: "AN-SECRET" });
    vi.stubEnv("INTERNAL_API_SECRET", "internal");
    fetchMock.mockImplementation(async () => new Response("{}", { status: 504 }));
    expect(await readGrowth(ADMIN, {})).toEqual({ ok: false, reason: "backend", ref: "AN-504" });
    fetchMock.mockImplementation(async () => new Response(JSON.stringify({ data: { items: "x" } }), { status: 200 }));
    expect(await readFeedback(ADMIN, {})).toEqual({ ok: false, reason: "backend", ref: "AN-SHAPE" });
    fetchMock.mockRejectedValue(new Error("down"));
    expect(await readGrowth(ADMIN, {})).toEqual({ ok: false, reason: "backend", ref: "AN-NET" });
  });

  it("marks feedback read with a POST, and never sends a malformed id", async () => {
    fetchMock.mockImplementation(async () => new Response(JSON.stringify({ data: { id: "00000000-0000-4000-8000-000000000000", read: true } }), { status: 200 }));
    expect((await markFeedbackRead(ADMIN, "00000000-0000-4000-8000-000000000000")).ok).toBe(true);
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe("https://api.example.test/api/internal/analytics/feedback/00000000-0000-4000-8000-000000000000/read");
    expect(init.method).toBe("POST");
    fetchMock.mockClear();
    expect((await markFeedbackRead(ADMIN, "../../x")).ok).toBe(false);
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
