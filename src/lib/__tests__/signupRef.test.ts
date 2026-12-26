import { describe, expect, it } from "vitest";
import contract from "@/app/contracts/api-contract.json";
import { REF_PATTERN } from "@/app/contracts/analytics";
import { normalizeRef, REF_STORAGE_KEY, REF_TTL_MS, referrerHost, refFromSearch, rememberRef, storedRef, storedTags, tagsFrom } from "../signupRef";

function memory() {
  const m = new Map<string, string>();
  return {
    m,
    getItem: (k: string) => m.get(k) ?? null,
    setItem: (k: string, v: string) => void m.set(k, v),
    removeItem: (k: string) => void m.delete(k),
  };
}

describe("signup campaign tag (ANL-01)", () => {
  it("uses the contract's pattern", () => {
    expect(REF_PATTERN).toBe(contract.analytics.refPattern);
  });

  it("normalizes a tag and drops anything else", () => {
    expect(normalizeRef("  Launch-Week ")).toBe("launch-week");
    expect(normalizeRef("../etc")).toBeUndefined();
    expect(normalizeRef("a".repeat(41))).toBeUndefined();
    expect(normalizeRef(3)).toBeUndefined();
  });

  it("reads ?ref= first, then utm_source", () => {
    expect(refFromSearch("?ref=case-study&utm_source=x")).toBe("case-study");
    expect(refFromSearch("?utm_source=LinkedIn")).toBe("linkedin");
    expect(refFromSearch("?ref=<b>")).toBeUndefined();
    expect(refFromSearch("")).toBeUndefined();
  });

  it("keeps the first tag for 30 days, then forgets it", () => {
    const s = memory();
    rememberRef("?ref=first", s, 1000);
    rememberRef("?ref=second", s, 2000);
    expect(storedRef(s, 3000)).toBe("first");
    expect(JSON.parse(s.m.get(REF_STORAGE_KEY)!)).toEqual({ ref: "first", at: 1000 });
    expect(storedRef(s, 1000 + REF_TTL_MS + 1)).toBeUndefined();
    expect(s.m.has(REF_STORAGE_KEY)).toBe(false);
    rememberRef("?ref=second", s, 5000);
    expect(storedRef(s, 5000)).toBe("second");
  });

  it("falls back to the referring site and keeps utm_campaign", () => {
    expect(tagsFrom("?utm_campaign=Launch_Tweet", "https://www.google.com/search?q=x", "getitdone.app")).toEqual({
      ref: "google.com",
      campaign: "launch_tweet",
    });
    expect(referrerHost("https://getitdone.app/pricing", "getitdone.app")).toBeUndefined();
    expect(referrerHost("javascript:alert(1)", "getitdone.app")).toBeUndefined();
    const s = memory();
    rememberRef("?utm_campaign=x1", s, 10, "https://news.ycombinator.com/item", "getitdone.app");
    expect(storedTags(s, 20)).toEqual({ ref: "news.ycombinator.com", campaign: "x1" });
  });

  it("survives broken storage", () => {
    const s = memory();
    s.m.set(REF_STORAGE_KEY, "{not json");
    expect(storedRef(s)).toBeUndefined();
    expect(storedRef(null)).toBeUndefined();
    const throwing = { getItem: () => null, setItem: () => { throw new Error("full"); }, removeItem: () => undefined };
    expect(() => rememberRef("?ref=x", throwing)).not.toThrow();
  });
});
