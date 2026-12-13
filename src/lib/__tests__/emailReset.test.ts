import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("@/app/api/userRequests", () => ({
  requestPasswordResetEmail: vi.fn(),
  confirmPasswordReset: vi.fn(),
  recoverPassword: vi.fn(),
}));

import * as userApi from "@/app/api/userRequests";
import contract from "@/app/contracts/api-contract.json";
import { passwordResetConfirmPath, passwordResetPath, passwordResetRequestPath } from "@/app/api/paths";
import { PasswordResetConfirmSchema, PasswordResetRequestSchema } from "@/app/contracts/requests";
import { PasswordResetConfirmedSchema, PasswordResetStatusSchema } from "@/app/contracts/responses";
import { signupPasswordError } from "@/app/components/auth/authCopy";
import { sendResetEmail } from "@/app/components/auth/ForgotPasswordTabs";
import { resetNoticeText, RESET_DONE } from "@/lib/recoveryCodes";
import {
  EMAIL_RESET_SUCCESS_HREF,
  NEW_LINK_HREF,
  RESET_PAGE_ERRORS,
  RESET_TABS_COPY,
  confirmFailureOf,
  consumeResetToken,
  resetMethodHref,
  resetMethodOf,
  resetTokenFromHash,
  sendOutcomeOf,
  validateNewPasswordForm,
  type ResetWindow,
} from "@/lib/emailReset";

/** FEAT-02 (plan 69b): the pure rules behind reset by email link. */
const TOKEN = "Q2hvb3NlIGEgbmV3IHBhc3N3b3Jk_-x";

afterEach(() => vi.clearAllMocks());

describe("/forgot-password's tab (`?method=`)", () => {
  it("email is the default; `code` picks the recovery code; email off is always the code form", () => {
    expect(resetMethodOf(undefined, true)).toBe("email");
    expect(resetMethodOf(null, true)).toBe("email");
    expect(resetMethodOf("email", true)).toBe("email");
    expect(resetMethodOf("code", true)).toBe("code");
    expect(resetMethodOf("CODE", true)).toBe("email");
    expect(resetMethodOf(["code", "email"], true)).toBe("code");
    expect(resetMethodOf("email", false)).toBe("code");
    expect(resetMethodOf(undefined, false)).toBe("code");
  });

  it("a tab's URL keeps the rest of the query", () => {
    expect(resetMethodHref("code", "")).toBe("?method=code");
    expect(resetMethodHref("email", "?method=code&next=%2Foauth%2Fauthorize")).toBe("?method=email&next=%2Foauth%2Fauthorize");
    expect(NEW_LINK_HREF).toBe("/forgot-password?method=email");
  });
});

describe("onSend: the email tab's request", () => {
  it("is wired to the BFF request route with the email", async () => {
    vi.mocked(userApi.requestPasswordResetEmail).mockResolvedValueOnce({ ok: true, status: 202, data: undefined as never });
    expect(await sendResetEmail("rence@example.test")).toEqual({ kind: "sent" });
    expect(userApi.requestPasswordResetEmail).toHaveBeenCalledWith({ email: "rence@example.test" });
  });

  it("a 503 switches to the code tab; a 429 shows the BE's message", async () => {
    vi.mocked(userApi.requestPasswordResetEmail).mockResolvedValueOnce({ ok: false, status: 503, kind: "http", message: "Email reset isn't available right now." });
    expect(await sendResetEmail("rence@example.test")).toEqual({ kind: "unavailable" });
    vi.mocked(userApi.requestPasswordResetEmail).mockResolvedValueOnce({ ok: false, status: 429, kind: "http", message: "Too many requests." });
    expect(await sendResetEmail("rence@example.test")).toEqual({ kind: "error", message: "Too many requests." });
  });

  it("an aborted request shows nothing", async () => {
    vi.mocked(userApi.requestPasswordResetEmail).mockResolvedValueOnce({ ok: false, status: 0, kind: "aborted", message: "aborted" });
    expect(await sendResetEmail("rence@example.test")).toEqual({ kind: "error", message: "" });
  });

  it("sendOutcomeOf", () => {
    expect(sendOutcomeOf({ ok: true })).toEqual({ kind: "sent" });
    expect(sendOutcomeOf({ ok: false, status: 503, message: "x" })).toEqual({ kind: "unavailable" });
    expect(sendOutcomeOf({ ok: false, status: 502, message: "Couldn't send the link." })).toEqual({ kind: "error", message: "Couldn't send the link." });
  });
});

describe("/reset-password reads the token from the fragment and clears it", () => {
  const fakeWindow = (hash: string, search = ""): ResetWindow & { calls: unknown[][] } => {
    const calls: unknown[][] = [];
    return {
      calls,
      location: { hash, pathname: "/reset-password", search },
      history: { state: { __NA: true }, replaceState: (...args: unknown[]) => void calls.push(args) },
    };
  };

  it("reads `#token=…` and replaces the URL with one without the fragment, keeping the router state", () => {
    const win = fakeWindow(`#token=${TOKEN}`, "?utm=x");
    expect(consumeResetToken(win)).toBe(TOKEN);
    expect(win.calls).toEqual([[{ __NA: true }, "", "/reset-password?utm=x"]]);
  });

  it("no fragment: no token and no history change", () => {
    const win = fakeWindow("");
    expect(consumeResetToken(win)).toBeNull();
    expect(win.calls).toHaveLength(0);
  });

  it("a fragment without a well-formed token is no token, and is still removed", () => {
    for (const hash of ["#", "#token=", "#foo=bar", "#token=has%20space", `#token=${"a".repeat(65)}`, "#token=a+b/c="]) {
      const win = fakeWindow(hash);
      expect(consumeResetToken(win)).toBeNull();
      expect(win.calls.length).toBe(hash ? 1 : 0);
    }
    expect(resetTokenFromHash(`token=${TOKEN}`)).toBe(TOKEN);
    expect(resetTokenFromHash(`#a=1&token=${TOKEN}`)).toBe(TOKEN);
    expect(resetTokenFromHash(`#token=${"a".repeat(64)}`)).toBe("a".repeat(64));
  });
});

describe("/reset-password's form", () => {
  const check = (newPassword: string, confirmPassword: string) =>
    validateNewPasswordForm({ newPassword, confirmPassword }, signupPasswordError);

  it("signup's password rule, and a matching confirmation", () => {
    expect(check("lemontree42", "lemontree42")).toEqual({});
    expect(check("", "").newPassword).toBeTruthy();
    expect(signupPasswordError("abc")).toBeTruthy();
    expect(check("abc", "abc").newPassword).toBe(signupPasswordError("abc"));
    expect(check("lemontree42", "").confirmPassword).toBe(RESET_PAGE_ERRORS.confirmMissing);
    expect(check("lemontree42", "lemontree4").confirmPassword).toBe(RESET_PAGE_ERRORS.confirmMismatch);
  });

  it("success goes to log in, which shows the reset alert without the codes-left sentence", () => {
    expect(EMAIL_RESET_SUCCESS_HREF).toBe("/login?reset=1");
    const q = new URLSearchParams(EMAIL_RESET_SUCCESS_HREF.split("?")[1]);
    expect(resetNoticeText(q.get("reset"), q.get("left"))).toBe(RESET_DONE);
  });

  it("a 400 adds 'Ask for a new link'; a 429 shows only its message", () => {
    expect(confirmFailureOf({ status: 400, message: "This reset link is invalid or has expired. Ask for a new one." })).toEqual({
      message: "This reset link is invalid or has expired. Ask for a new one.",
      newLink: true,
    });
    expect(confirmFailureOf({ status: 429, message: "Wait." })).toEqual({ message: "Wait.", newLink: false });
  });
});

describe("transport schemas (BE 69a §3)", () => {
  it("request: only `email`, trimmed and checked", () => {
    expect(PasswordResetRequestSchema.parse({ email: " rence@example.test ", x: 1 })).toEqual({ email: "rence@example.test" });
    expect(PasswordResetRequestSchema.safeParse({ email: "nope" }).success).toBe(false);
  });

  it("confirm: a base64url token of at most 64 characters and signup's password rule", () => {
    expect(PasswordResetConfirmSchema.safeParse({ token: TOKEN, newPassword: "lemontree42" }).success).toBe(true);
    expect(PasswordResetConfirmSchema.safeParse({ token: "a".repeat(64), newPassword: "lemontree42" }).success).toBe(true);
    expect(PasswordResetConfirmSchema.safeParse({ token: "a".repeat(65), newPassword: "lemontree42" }).success).toBe(false);
    expect(PasswordResetConfirmSchema.safeParse({ token: TOKEN, newPassword: "short" }).success).toBe(false);
    expect(Object.keys(PasswordResetConfirmSchema.shape)).toEqual(["token", "newPassword"]);
  });

  it("status and confirmed responses", () => {
    expect(PasswordResetStatusSchema.parse({ emailEnabled: true, brevo: "x" })).toEqual({ emailEnabled: true });
    expect(PasswordResetStatusSchema.safeParse({}).success).toBe(false);
    expect(PasswordResetConfirmedSchema.parse({ userId: "x" })).toEqual({});
  });
});

describe("contract (BE 69a §3, synced)", () => {
  const c = contract.passwordReset;

  it("the paths, fields and limits match the vendored BE contract", () => {
    expect(passwordResetPath()).toBe(contract.routes.authPasswordReset);
    expect(passwordResetRequestPath()).toBe(contract.routes.authPasswordResetRequest);
    expect(passwordResetConfirmPath()).toBe(contract.routes.authPasswordResetConfirm);
    expect(Object.keys(PasswordResetStatusSchema.shape)).toEqual(c.fields.status);
    expect(Object.keys(PasswordResetRequestSchema.shape)).toEqual(c.fields.requestBody);
    expect(Object.keys(PasswordResetConfirmSchema.shape)).toEqual(c.fields.confirmBody);
    const at = "@example.test";
    expect(PasswordResetRequestSchema.safeParse({ email: "a".repeat(c.emailMax - at.length) + at }).success).toBe(true);
    expect(PasswordResetRequestSchema.safeParse({ email: "a".repeat(c.emailMax - at.length + 1) + at }).success).toBe(false);
    expect(PasswordResetConfirmSchema.safeParse({ token: "a".repeat(c.tokenMax), newPassword: "lemontree42" }).success).toBe(true);
    expect(PasswordResetConfirmSchema.safeParse({ token: "a".repeat(c.tokenMax + 1), newPassword: "lemontree42" }).success).toBe(false);
  });

  it("the link lands on /reset-password with the token in the fragment, which the page reads", () => {
    expect(c.linkPath).toBe("/reset-password");
    expect(resetTokenFromHash(`#token=${TOKEN}`)).toBe(TOKEN);
  });

  it("the FE's fixed copy matches the BE's 503 sentence", () => {
    expect(RESET_TABS_COPY.emailUnavailable).toBe(c.messages.unavailable);
  });
});
