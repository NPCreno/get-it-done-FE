import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

const blobMock = vi.hoisted(() => ({ list: vi.fn(), del: vi.fn() }));
vi.mock("@vercel/blob", () => blobMock);

const HOST = "store1.public.blob.vercel-storage.com";
const SECRET = "cron-secret-0123456789";
const DAY = 86_400_000;
const at = (msAgo: number) => new Date(Date.now() - msAgo).toISOString();
const file = (pathname: string, msAgo = 2 * DAY) => ({ url: `https://${HOST}/${pathname}`, pathname, size: 10, uploadedAt: at(msAgo) });

const KEPT = file("bulletin/u1/kept.png");
const STRAY = file("bulletin/u1/stray.png");
const YOUNG = file("bulletin/u1/young.png", 60_000);

function req(auth?: string, query = "") {
  const headers = new Headers();
  if (auth) headers.set("authorization", auth);
  return new NextRequest(new URL(`/api/cron/upload-sweep${query}`, "https://example.test"), { headers });
}

/** The store gives only what is in the folder asked for. */
const stored = (all: ReturnType<typeof file>[]) =>
  blobMock.list.mockImplementation(async ({ prefix }: { prefix: string }) => ({ blobs: all.filter((b) => b.pathname.startsWith(prefix)), hasMore: false }));

let fetchMock: ReturnType<typeof vi.fn>;
const backendSays = (referenced: string[], status = 200) =>
  fetchMock.mockImplementation(async () => new Response(JSON.stringify({ status: "success", data: { referenced } }), { status }));

beforeEach(() => {
  vi.stubEnv("CRON_SECRET", SECRET);
  vi.stubEnv("BLOB_READ_WRITE_TOKEN", "vercel_blob_rw_test");
  vi.stubEnv("BLOB_STORE_ID", "store_store1");
  vi.stubEnv("INTERNAL_API_SECRET", "internal");
  vi.stubEnv("NEXT_PUBLIC_API_URL", "https://api.example.test/api");
  vi.stubEnv("UPLOAD_SWEEP_DELETE", "");
  stored([KEPT, STRAY, YOUNG]);
  blobMock.del.mockResolvedValue(undefined);
  fetchMock = vi.fn();
  vi.stubGlobal("fetch", fetchMock);
  backendSays([KEPT.url]);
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

describe("upload sweep route (OPS-11)", () => {
  it("is a 404 without the cron secret, with a wrong one, or when none is set", async () => {
    expect((await run(req())).status).toBe(404);
    expect((await run(req(`Bearer ${SECRET}x`))).status).toBe(404);
    vi.stubEnv("CRON_SECRET", "");
    expect((await run(req("Bearer "))).status).toBe(404);
    expect(blobMock.list).not.toHaveBeenCalled();
  });

  it("only reports by default: names the old unrecorded file, deletes nothing", async () => {
    const { status, body } = await run(req(`Bearer ${SECRET}`));
    expect(status).toBe(200);
    expect(body.data).toMatchObject({ mode: "dry-run", scanned: 3, recorded: 1, tooNew: 1, strays: 1, deleted: 0 });
    expect(body.data.strayPaths).toEqual([STRAY.pathname]);
    expect(blobMock.del).not.toHaveBeenCalled();
    const sent = JSON.parse(fetchMock.mock.calls[0][1].body);
    expect(sent.urls.sort()).toEqual([KEPT.url, STRAY.url].sort());
    expect(fetchMock.mock.calls[0][1].headers["X-Internal-Secret"]).toBe("internal");
    expect(blobMock.list).toHaveBeenCalledWith(expect.objectContaining({ prefix: "bulletin/" }));
  });

  it("with UPLOAD_SWEEP_DELETE=true deletes only the strays; ?dryRun=1 still only reports", async () => {
    vi.stubEnv("UPLOAD_SWEEP_DELETE", "true");
    const { body } = await run(req(`Bearer ${SECRET}`));
    expect(body.data).toMatchObject({ mode: "delete", strays: 1, deleted: 1 });
    expect(blobMock.del).toHaveBeenCalledWith([STRAY.url]);
    blobMock.del.mockClear();
    const dry = await run(req(`Bearer ${SECRET}`, "?dryRun=1"));
    expect(dry.body.data.mode).toBe("dry-run");
    expect(blobMock.del).not.toHaveBeenCalled();
  });

  it("deletes nothing when the backend can't answer or answers badly", async () => {
    vi.stubEnv("UPLOAD_SWEEP_DELETE", "true");
    backendSays([], 500);
    expect((await run(req(`Bearer ${SECRET}`))).status).toBe(502);
    fetchMock.mockImplementation(async () => new Response(JSON.stringify({ data: { referenced: "nope" } }), { status: 200 }));
    expect((await run(req(`Bearer ${SECRET}`))).status).toBe(502);
    fetchMock.mockImplementation(async () => {
      throw new Error("down");
    });
    expect((await run(req(`Bearer ${SECRET}`))).status).toBe(502);
    expect(blobMock.del).not.toHaveBeenCalled();
  });

  it("FEAT-31: files of tasks are swept too, and the website's own media never", async () => {
    vi.stubEnv("UPLOAD_SWEEP_DELETE", "true");
    const lost = file("tasks/u1/lost.pdf");
    stored([KEPT, lost, file("media/hero.webp")]);
    const { body } = await run(req(`Bearer ${SECRET}`));
    expect(body.data).toMatchObject({ scanned: 2, strays: 1, deleted: 1 });
    expect(blobMock.del).toHaveBeenCalledWith([lost.url]);
  });

  it("doesn't call the backend when nothing is old enough", async () => {
    stored([YOUNG]);
    const { body } = await run(req(`Bearer ${SECRET}`));
    expect(body.data).toMatchObject({ strays: 0, tooNew: 1 });
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
