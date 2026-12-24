import { describe, expect, it } from "vitest";
import contract from "@/app/contracts/api-contract.json";
import { VerifyEmailRequestSchema } from "@/app/contracts/requests";
import { EmailVerificationStatusSchema, EmailVerifiedSchema } from "@/app/contracts/responses";
import { buildVerifyEmailPayload, toVerifyResponse } from "@/app/api/auth/verify-email/payload";
import { VERIFY_BANNER_COPY, VERIFY_HOME_HREF, showVerifyBanner, verifyRowState, verifyStateOf } from "../emailVerify";

const TOKEN = "AbC_-123xYz_-456aBc_-789dEf_-012gHi_-345jKl";

describe("FEAT-13 email verification rules", () => {
  it("the banner shows only for an unconfirmed account when email works", () => {
    expect(showVerifyBanner(undefined)).toBe(false);
    expect(showVerifyBanner({ verified: false, emailEnabled: true })).toBe(true);
    expect(showVerifyBanner({ verified: true, emailEnabled: true })).toBe(false);
    expect(showVerifyBanner({ verified: false, emailEnabled: false })).toBe(false);
  });

  it("banner text names the address when known", () => {
    expect(VERIFY_BANNER_COPY.text("a@b.co")).toBe("Open the link we email to a@b.co so we know it reaches you.");
    expect(VERIFY_BANNER_COPY.text(null)).toBe("Open the link we email you so we know your address works.");
  });

  it("confirm answers map to page states", () => {
    expect(verifyStateOf({ ok: true, data: { alreadyVerified: false } })).toEqual({ kind: "confirmed" });
    expect(verifyStateOf({ ok: true, data: { alreadyVerified: true } })).toEqual({ kind: "already" });
    expect(verifyStateOf({ ok: false, status: 400, message: "bad" })).toEqual({ kind: "failed", message: "bad" });
    expect(verifyStateOf({ ok: false, status: 429, message: "wait" })).toEqual({ kind: "error", message: "wait" });
    expect(verifyStateOf({ ok: false, status: 0, message: "net" })).toEqual({ kind: "error", message: "net" });
    expect(VERIFY_HOME_HREF).toBe("/dashboard");
  });

  it("the BFF forwards only the token, and only a well-formed one", () => {
    expect(buildVerifyEmailPayload({ token: TOKEN, extra: "x" })).toEqual({ token: TOKEN });
    expect(buildVerifyEmailPayload({ token: "not a token" })).toBeNull();
    expect(buildVerifyEmailPayload({ token: "a".repeat(65) })).toBeNull();
    expect(buildVerifyEmailPayload(null)).toBeNull();
  });

  it("the BFF keeps only alreadyVerified or the BE's sentence", () => {
    expect(toVerifyResponse({ status: "success", data: { alreadyVerified: true, x: 1 } }, true)).toEqual({
      status: "success",
      data: { alreadyVerified: true },
    });
    expect(toVerifyResponse({ status: "success", data: {} }, true)).toBeNull();
    expect(toVerifyResponse(null, true)).toBeNull();
    expect(toVerifyResponse({ statusCode: 400, message: "expired", error: "Bad Request" }, false)).toEqual({
      status: "error",
      message: "expired",
    });
    expect(toVerifyResponse(null, false)).toEqual({ status: "error" });
  });

  it("schemas match the vendored contract", () => {
    const c = contract.emailVerification;
    expect(Object.keys(VerifyEmailRequestSchema.shape)).toEqual(c.fields.confirmBody);
    expect(Object.keys(EmailVerificationStatusSchema.shape)).toEqual(c.fields.status);
    expect(Object.keys(EmailVerifiedSchema.shape)).toEqual(c.fields.confirmed);
    expect(Object.keys(EmailVerifiedSchema.shape)).toEqual(c.fields.resent);
    expect(c.linkPath).toBe("/verify-email");
    expect(VerifyEmailRequestSchema.safeParse({ token: "a".repeat(c.tokenMax) }).success).toBe(true);
  });

  it("the Settings row: hidden while unknown, confirmed, or not confirmed with or without the send button", () => {
    expect(verifyRowState(undefined)).toBe("hidden");
    expect(verifyRowState({ verified: true, emailEnabled: false })).toBe("confirmed");
    expect(verifyRowState({ verified: false, emailEnabled: true })).toBe("unconfirmed");
    expect(verifyRowState({ verified: false, emailEnabled: false })).toBe("unconfirmedNoEmail");
  });
});
