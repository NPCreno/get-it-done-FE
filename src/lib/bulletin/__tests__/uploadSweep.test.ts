import { describe, expect, it } from "vitest";
import { chunk, GRACE_MS, isSweptFile, planSweep, sweepDeletes, type SweepBlob } from "../uploadSweep";

const HOST = "store1.public.blob.vercel-storage.com";
const NOW = new Date("2026-12-22T12:00:00Z");
const old = new Date(NOW.getTime() - GRACE_MS - 1000);
const fresh = new Date(NOW.getTime() - 60_000);
const blob = (pathname: string, uploadedAt = old, host = HOST): SweepBlob => ({
  url: `https://${host}/${pathname}`,
  pathname,
  size: 100,
  uploadedAt,
});

describe("upload sweep (OPS-11)", () => {
  it("only touches bulletin/ and tasks/<user>/<file> on this store", () => {
    expect(isSweptFile(blob("bulletin/u1/a.png"), HOST)).toBe(true);
    expect(isSweptFile(blob("bulletin/u1/a.png"), null)).toBe(true);
    expect(isSweptFile(blob("bulletin/u1/a.png", old, "other.public.blob.vercel-storage.com"), HOST)).toBe(false);
    expect(isSweptFile(blob("tasks/u1/a.pdf"), HOST)).toBe(true);
    expect(isSweptFile(blob("media/hero.webp"), HOST)).toBe(false);
    expect(isSweptFile(blob("bulletin/a.png"), HOST)).toBe(false);
    expect(isSweptFile(blob("bulletin/u1/sub/a.png"), HOST)).toBe(false);
    expect(isSweptFile(blob("bulletin//a.png"), HOST)).toBe(false);
    expect(isSweptFile({ url: `https://${HOST}/bulletin/u2/a.png`, pathname: "bulletin/u1/a.png" }, HOST)).toBe(false);
    expect(isSweptFile({ url: `http://${HOST}/bulletin/u1/a.png`, pathname: "bulletin/u1/a.png" }, HOST)).toBe(false);
  });

  it("strays are old, unrecorded bulletin files; recent ones and other folders are left", () => {
    const kept = blob("bulletin/u1/kept.png");
    const stray = blob("bulletin/u1/stray.png");
    const purged = blob("bulletin/u9/purged.png");
    const young = blob("bulletin/u1/young.png", fresh);
    const cms = blob("media/hero.webp");
    const plan = planSweep([kept, stray, purged, young, cms], [kept.url], HOST, NOW);
    expect(plan.strays.map((b) => b.pathname)).toEqual(["bulletin/u1/stray.png", "bulletin/u9/purged.png"]);
    expect(plan).toMatchObject({ recorded: 1, tooNew: 1, ignored: 1 });
  });

  it("a file just past the grace period is a stray, one just inside is not", () => {
    const edgeIn = blob("bulletin/u1/in.png", new Date(NOW.getTime() - GRACE_MS + 1000));
    const edgeOut = blob("bulletin/u1/out.png", new Date(NOW.getTime() - GRACE_MS - 1000));
    expect(planSweep([edgeIn, edgeOut], [], HOST, NOW).strays.map((b) => b.pathname)).toEqual(["bulletin/u1/out.png"]);
  });

  it("deletes only when the setting is exactly true and no dry run was asked", () => {
    expect(sweepDeletes(undefined, null)).toBe(false);
    expect(sweepDeletes("1", null)).toBe(false);
    expect(sweepDeletes("TRUE", null)).toBe(false);
    expect(sweepDeletes("true", "1")).toBe(false);
    expect(sweepDeletes("true", null)).toBe(true);
  });

  it("chunks in order", () => {
    expect(chunk([1, 2, 3, 4, 5], 2)).toEqual([[1, 2], [3, 4], [5]]);
    expect(chunk([], 2)).toEqual([]);
  });
});
