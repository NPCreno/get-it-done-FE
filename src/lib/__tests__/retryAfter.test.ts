import { describe, expect, it } from "vitest";
import { TOO_MANY_ATTEMPTS, parseRetryAfter, rateLimitMessage, waitPhrase } from "../retryAfter";

describe("UX-01 parseRetryAfter", () => {
  const now = Date.parse("2026-12-24T06:00:00Z");

  it("reads delta-seconds", () => {
    expect(parseRetryAfter("120", now)).toBe(120);
    expect(parseRetryAfter(" 1 ", now)).toBe(1);
  });

  it("reads an HTTP date", () => {
    expect(parseRetryAfter("Thu, 24 Dec 2026 06:05:00 GMT", now)).toBe(300);
  });

  it("drops junk, zero, the past and waits over a week", () => {
    for (const v of [null, undefined, "", "abc", "0", "-5", "1.5", "Thu, 24 Dec 2026 05:00:00 GMT", String(8 * 24 * 3600)]) {
      expect(parseRetryAfter(v, now)).toBeNull();
    }
  });
});

describe("UX-01 waitPhrase", () => {
  it("words the wait", () => {
    expect(waitPhrase(1)).toBe("1 second");
    expect(waitPhrase(45)).toBe("45 seconds");
    expect(waitPhrase(60)).toBe("1 minute");
    expect(waitPhrase(61)).toBe("2 minutes");
    expect(waitPhrase(900)).toBe("15 minutes");
    expect(waitPhrase(89 * 60)).toBe("89 minutes");
    expect(waitPhrase(3600 * 1.5)).toBe("about 2 hours");
    expect(waitPhrase(3600 * 3.2)).toBe("about 3 hours");
  });
});

describe("UX-01 rateLimitMessage", () => {
  it("keeps what was limited and replaces the vague wait", () => {
    expect(rateLimitMessage("Too many attempts. Please wait and try again.", 40)).toBe("Too many attempts. Try again in 40 seconds.");
    expect(rateLimitMessage("Too many tries. Wait 15 minutes and try again.", 900)).toBe("Too many tries. Try again in 15 minutes.");
    expect(rateLimitMessage("You've asked for 3 links this hour. Try again later.", 1800)).toBe(
      "You've asked for 3 links this hour. Try again in 30 minutes."
    );
  });

  it("uses fixed copy for text that is not a plain sentence", () => {
    expect(rateLimitMessage("ThrottlerException: Too Many Requests", 30)).toBe("Too many attempts. Try again in 30 seconds.");
    expect(rateLimitMessage(null, 120)).toBe("Too many attempts. Try again in 2 minutes.");
    expect(rateLimitMessage("Too many requests", 120)).toBe("Too many attempts. Try again in 2 minutes.");
  });

  it("is null without a wait, so callers keep today's copy", () => {
    expect(rateLimitMessage("Too many attempts. Please wait and try again.", null)).toBeNull();
    expect(rateLimitMessage("x", undefined)).toBeNull();
    expect(rateLimitMessage("x", 0)).toBeNull();
    expect(TOO_MANY_ATTEMPTS).toBe("Too many attempts. Wait a minute and try again.");
  });
});
