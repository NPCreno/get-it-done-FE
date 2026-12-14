import { describe, expect, it } from "vitest";
import { imageSize } from "../imageSize";
import { imageProblem, kindFromPayload, storeHost, uploadUrlProblem } from "../uploadRules";

const png = (w: number, h: number) => {
  const b = new Uint8Array(33);
  b.set([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 13, 0x49, 0x48, 0x44, 0x52]);
  new DataView(b.buffer).setUint32(16, w);
  new DataView(b.buffer).setUint32(20, h);
  return b;
};

const jpeg = (w: number, h: number) =>
  new Uint8Array([
    0xff, 0xd8, 0xff, 0xe0, 0x00, 0x04, 0x00, 0x00, // APP0, 2 bytes of data
    0xff, 0xc0, 0x00, 0x11, 0x08, h >> 8, h & 255, w >> 8, w & 255, 0x03, 0, 0, 0, 0, 0, 0, 0, 0, 0,
  ]);

describe("image size", () => {
  it("reads PNG and JPEG sizes", () => {
    expect(imageSize(png(300, 200))).toEqual({ type: "image/png", width: 300, height: 200 });
    expect(imageSize(jpeg(1920, 1080))).toEqual({ type: "image/jpeg", width: 1920, height: 1080 });
  });
  it("refuses other bytes", () => {
    expect(imageSize(new TextEncoder().encode("GIF89a........................"))).toBeNull();
    expect(imageSize(png(0, 10))).toBeNull();
  });
});

describe("upload rules", () => {
  const host = storeHost("store_wwkx7Te3YoScAIqI");
  const ok = `https://${host}/bulletin/u1/sticker-abc.png`;
  it("accepts a file in my folder of this store", () => {
    expect(host).toBe("wwkx7te3yoscaiqi.public.blob.vercel-storage.com");
    expect(uploadUrlProblem(ok, "u1", host)).toBeNull();
  });
  it("refuses another folder, store, query or scheme", () => {
    expect(uploadUrlProblem(ok, "u2", host)).not.toBeNull();
    expect(uploadUrlProblem(ok.replace("wwkx", "abcd"), "u1", host)).not.toBeNull();
    expect(uploadUrlProblem(`${ok}?x=1`, "u1", host)).not.toBeNull();
    expect(uploadUrlProblem(ok.replace("https", "http"), "u1", host)).not.toBeNull();
    expect(uploadUrlProblem(`https://${host}/bulletin/u1/`, "u1", host)).not.toBeNull();
    expect(uploadUrlProblem(`https://evil.example/bulletin/u1/a.png`, "u1", null)).not.toBeNull();
  });
  it("checks type, bytes and pixels per kind", () => {
    expect(imageProblem("sticker", { type: "image/jpeg", bytes: 10 })).toMatch(/PNG/);
    expect(imageProblem("sticker", { type: "image/png", bytes: 1048577 })).toMatch(/1 MB/);
    expect(imageProblem("background", { type: "image/jpeg", bytes: 5242880, width: 8192, height: 100 })).toBeNull();
    expect(imageProblem("background", { type: "image/png", bytes: 10, width: 9000, height: 100 })).toMatch(/pixels/);
    expect(kindFromPayload('{"kind":"background"}')).toBe("background");
    expect(kindFromPayload('{"kind":"x"}')).toBeNull();
  });
});
