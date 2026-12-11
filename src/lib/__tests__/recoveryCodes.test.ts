import { MutationObserver, QueryObserver } from "@tanstack/react-query";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/app/api/userRequests", () => ({
  getRecoveryCodes: vi.fn(),
  createRecoveryCodes: vi.fn(),
  getUser: vi.fn(),
}));

import * as userApi from "@/app/api/userRequests";
import contract from "@/app/contracts/api-contract.json";
import { CreateRecoveryCodesRequestSchema, RecoverRequestSchema } from "@/app/contracts/requests";
import { CreatedRecoveryCodesSchema, RecoverResultSchema, RecoveryCodesStatusSchema } from "@/app/contracts/responses";
import { passwordHint } from "@/app/components/auth/authCopy";
import {
  RECOVERY_DIALOG_START,
  RECOVERY_ERRORS,
  RECOVERY_FILE_NAME,
  RECOVERY_NUDGE_KEY,
  RECOVERY_SETTINGS_COPY,
  RESET_DONE,
  canCloseRecoveryDialog,
  dismissRecoveryNudge,
  formatRecoveryCode,
  hasRecoverySet,
  isRecoveryCode,
  normalizeRecoveryCode,
  recoverRequestBody,
  recoveryCodesClipboardText,
  recoveryCodesFileText,
  recoveryCodesLow,
  recoveryDialogReducer,
  recoveryStatusText,
  recoverySuccessHref,
  resetNoticeText,
  shouldShowRecoveryNudge,
  validateRecoveryForm,
  type RecoveryDialogState,
  type RecoveryFormValues,
} from "../recoveryCodes";
import { invalidationsFor } from "../query/invalidation";
import { qk, resourceOf } from "../query/keys";
import { createRecoveryCodesOptions } from "../query/recoveryCodes";
import { recoveryCodesSpec } from "../query/specs";
import { flush, okResult, testClient } from "../query/__tests__/helpers";

const U = "u1";
const TZ = "Asia/Manila";
const CODES = [
  "7K3M-Q9TD-2WXA-H5RB",
  "A1B2-C3D4-E5F6-G7H8",
  "JKMN-PQRS-TVWX-YZ01",
  "2345-6789-ABCD-EFGH",
  "ZZZZ-YYYY-XXXX-WWWW",
  "0000-1111-2222-3333",
  "4444-5555-6666-7777",
  "8888-9999-AAAA-BBBB",
  "CCCC-DDDD-EEEE-FFFF",
  "GGGG-HHHH-JJJJ-KKKK",
];

beforeEach(() => vi.clearAllMocks());
afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("the code input is normalised like the BE does it", () => {
  it("accepts spaces, lowercase and no dashes", () => {
    expect(normalizeRecoveryCode("7k3m q9td 2wxa h5rb")).toBe("7K3MQ9TD2WXAH5RB");
    expect(normalizeRecoveryCode("7K3MQ9TD2WXAH5RB")).toBe("7K3MQ9TD2WXAH5RB");
    expect(normalizeRecoveryCode("  7k3m-q9td - 2wxa\th5rb ")).toBe("7K3MQ9TD2WXAH5RB");
  });

  it("maps the letters people mistake for digits: O → 0, I and L → 1", () => {
    expect(normalizeRecoveryCode("oOiIlL")).toBe("001111");
  });

  it("groups in fours for display and sending", () => {
    expect(formatRecoveryCode("7K3MQ9TD2WXAH5RB")).toBe("7K3M-Q9TD-2WXA-H5RB");
    expect(formatRecoveryCode("ABCDE")).toBe("ABCD-E");
    expect(formatRecoveryCode("")).toBe("");
  });

  it("a code is 16 Crockford base32 characters (no U), after normalising", () => {
    expect(isRecoveryCode("7k3m q9td 2wxa h5rb")).toBe(true);
    expect(isRecoveryCode("7K3M-Q9TD-2WXA-H5RO")).toBe(true); // O reads as 0
    expect(isRecoveryCode("7K3M-Q9TD-2WXA-H5R")).toBe(false); // 15
    expect(isRecoveryCode("7K3M-Q9TD-2WXA-H5RBB")).toBe(false); // 17
    expect(isRecoveryCode("7K3M-Q9TD-2WXA-H5RU")).toBe(false); // U is not in the alphabet
    expect(isRecoveryCode("7K3M-Q9TD-2WXA-H5R!")).toBe(false);
  });
});

describe("the reset form's validation", () => {
  const pwError = (p: string) => {
    const h = passwordHint(p, true);
    return h && h.tone === "error" ? h.text : null;
  };
  const valid: RecoveryFormValues = {
    identifier: "rence",
    code: "7k3m q9td 2wxa h5rb",
    newPassword: "lemontree42",
    confirmPassword: "lemontree42",
  };

  it("a complete form is valid", () => {
    expect(validateRecoveryForm(valid, pwError)).toEqual({});
  });

  it("an empty form flags every field, in order", () => {
    const errors = validateRecoveryForm({ identifier: " ", code: "", newPassword: "", confirmPassword: "" }, pwError);
    expect(Object.keys(errors)).toEqual(["identifier", "code", "newPassword", "confirmPassword"]);
    expect(errors.identifier).toBe(RECOVERY_ERRORS.identifier);
    expect(errors.code).toBe(RECOVERY_ERRORS.codeMissing);
    expect(errors.newPassword).toBe("Password is required");
    expect(errors.confirmPassword).toBe(RECOVERY_ERRORS.confirmMissing);
  });

  it("a malformed code, signup's password rule and a mismatch", () => {
    const errors = validateRecoveryForm({ ...valid, code: "1234", newPassword: "short", confirmPassword: "shorts" }, pwError);
    expect(errors.code).toBe(RECOVERY_ERRORS.codeShape);
    expect(errors.newPassword).toBe("Password must be at least 6 characters long");
    expect(errors.confirmPassword).toBe(RECOVERY_ERRORS.confirmMismatch);
    expect(validateRecoveryForm({ ...valid, newPassword: "nonumbers", confirmPassword: "nonumbers" }, pwError).newPassword).toBe(
      "Password must contain at least one number"
    );
  });

  it("sends the identifier trimmed and the code normalised, never the confirmation", () => {
    const body = recoverRequestBody({ ...valid, identifier: "  rence@example.test " });
    expect(body).toEqual({ identifier: "rence@example.test", code: "7K3M-Q9TD-2WXA-H5RB", newPassword: "lemontree42" });
    expect(RecoverRequestSchema.safeParse(body).success).toBe(true);
  });
});

describe("the success redirect carries `left`, and the login alert reads it", () => {
  it("goes to /login?reset=1&left=N", () => {
    expect(recoverySuccessHref(9)).toBe("/login?reset=1&left=9");
    expect(recoverySuccessHref(0)).toBe("/login?reset=1&left=0");
    expect(recoverySuccessHref(-1)).toBe("/login?reset=1&left=0");
    expect(recoverySuccessHref(1.5)).toBe("/login?reset=1&left=0");
  });

  it("says how many codes are left only at 2 or fewer", () => {
    expect(resetNoticeText("1", "9")).toBe(RESET_DONE);
    expect(resetNoticeText("1", "3")).toBe(RESET_DONE);
    expect(resetNoticeText("1", "2")).toBe(`${RESET_DONE} You have 2 recovery codes left. Create new ones in Settings.`);
    expect(resetNoticeText("1", "1")).toBe(`${RESET_DONE} You have 1 recovery code left. Create new ones in Settings.`);
    expect(resetNoticeText("1", "0")).toBe(`${RESET_DONE} You have 0 recovery codes left. Create new ones in Settings.`);
  });

  it("no alert without reset=1; a malformed left shows only the first sentence", () => {
    expect(resetNoticeText(null, "2")).toBeNull();
    expect(resetNoticeText("true", "2")).toBeNull();
    expect(resetNoticeText("1", null)).toBe(RESET_DONE);
    expect(resetNoticeText("1", "-1")).toBe(RESET_DONE);
    expect(resetNoticeText("1", "<b>")).toBe(RESET_DONE);
  });
});

describe("Settings: the status line", () => {
  it("not set up", () => {
    expect(recoveryStatusText(undefined)).toBe(RECOVERY_SETTINGS_COPY.notSetUp);
    expect(recoveryStatusText({ total: 0, remaining: 0, createdAt: null })).toBe(RECOVERY_SETTINGS_COPY.notSetUp);
    expect(hasRecoverySet({ total: 0, createdAt: null })).toBe(false);
  });

  it("N of 10 left · created 9 Dec 2026, in the local zone", () => {
    const status = { total: 10, remaining: 7, createdAt: "2026-12-09T03:00:00.000Z" };
    expect(recoveryStatusText(status, TZ)).toBe("7 of 10 left · created 9 Dec 2026");
    expect(hasRecoverySet(status)).toBe(true);
    // 23:30 UTC on the 8th is the 9th in Manila.
    expect(recoveryStatusText({ ...status, createdAt: "2026-12-08T23:30:00.000Z" }, TZ)).toBe("7 of 10 left · created 9 Dec 2026");
  });

  it("amber at 2 or fewer", () => {
    expect(recoveryCodesLow(3)).toBe(false);
    expect(recoveryCodesLow(2)).toBe(true);
    expect(recoveryCodesLow(0)).toBe(true);
  });

  it("the download has the date and the username on top, then one code per line", () => {
    const text = recoveryCodesFileText(CODES, "rence", "2026-12-09T03:00:00.000Z", TZ);
    const lines = text.split("\n");
    expect(lines[0]).toBe("Get It Done recovery codes for rence, created 9 Dec 2026");
    expect(lines[1]).toBe("");
    expect(lines.slice(2, 12)).toEqual(CODES);
    expect(RECOVERY_FILE_NAME).toBe("get-it-done-recovery-codes.txt");
    expect(recoveryCodesClipboardText(CODES).split("\n")).toEqual(CODES);
  });
});

describe("the dialog: no closing before the checkbox, and the codes go when it closes", () => {
  const created: RecoveryDialogState = recoveryDialogReducer(RECOVERY_DIALOG_START, {
    type: "created",
    codes: CODES,
    createdAt: "2026-12-09T03:00:00.000Z",
  });

  it("step 1 can always close", () => {
    expect(canCloseRecoveryDialog(RECOVERY_DIALOG_START)).toBe(true);
    expect(recoveryDialogReducer(RECOVERY_DIALOG_START, { type: "close" })).toBe(RECOVERY_DIALOG_START);
  });

  it("step 2 can't close before the checkbox is ticked", () => {
    expect(created.step).toBe("codes");
    expect(canCloseRecoveryDialog(created)).toBe(false);
    expect(recoveryDialogReducer(created, { type: "close" })).toBe(created);
    const unticked = recoveryDialogReducer(recoveryDialogReducer(created, { type: "saved", saved: true }), { type: "saved", saved: false });
    expect(canCloseRecoveryDialog(unticked)).toBe(false);
  });

  it("once ticked, closing drops the codes", () => {
    const saved = recoveryDialogReducer(created, { type: "saved", saved: true });
    expect(canCloseRecoveryDialog(saved)).toBe(true);
    const closed = recoveryDialogReducer(saved, { type: "close" });
    expect(closed).toEqual({ step: "password" });
    expect(JSON.stringify(closed)).not.toContain("7K3M");
  });

  it("the state keeps its own copy of the codes", () => {
    const source = [...CODES];
    const s = recoveryDialogReducer(RECOVERY_DIALOG_START, { type: "created", codes: source, createdAt: "x" });
    source.length = 0;
    expect(s.step === "codes" && s.codes).toHaveLength(10);
  });
});

describe("the dashboard nudge", () => {
  const store = (initial: Record<string, string> = {}) => {
    const data = { ...initial };
    return {
      data,
      getItem: (k: string) => (k in data ? data[k] : null),
      setItem: (k: string, v: string) => {
        data[k] = v;
      },
    };
  };

  it("shows for someone with no usable codes who hasn't dismissed it", () => {
    expect(shouldShowRecoveryNudge(store(), false, { remaining: 0 })).toBe(true);
  });

  it("hides once codes exist, while loading, on /demo and without storage", () => {
    expect(shouldShowRecoveryNudge(store(), false, { remaining: 10 })).toBe(false);
    expect(shouldShowRecoveryNudge(store(), false, undefined)).toBe(false);
    expect(shouldShowRecoveryNudge(store(), true, { remaining: 0 })).toBe(false);
    expect(shouldShowRecoveryNudge(null, false, { remaining: 0 })).toBe(false);
  });

  it("dismissing stores gid:recovery-nudge-dismissed and hides it for good", () => {
    const s = store();
    dismissRecoveryNudge(s);
    expect(RECOVERY_NUDGE_KEY).toBe("gid:recovery-nudge-dismissed");
    expect(s.data[RECOVERY_NUDGE_KEY]).toBe("1");
    expect(shouldShowRecoveryNudge(s, false, { remaining: 0 })).toBe(false);
  });

  it("storage that throws counts as dismissed", () => {
    const broken = {
      getItem: () => {
        throw new Error("denied");
      },
      setItem: () => {
        throw new Error("denied");
      },
    };
    expect(shouldShowRecoveryNudge(broken, false, { remaining: 0 })).toBe(false);
    expect(() => dismissRecoveryNudge(broken)).not.toThrow();
  });
});

describe("contract (BE 68a §3)", () => {
  it("matches the vendored BE contract's recovery section", () => {
    const r = contract.recovery;
    expect(r.codesPerSet).toBe(10);
    expect(r.codeLength).toBe(16);
    expect(isRecoveryCode("A".repeat(r.codeLength))).toBe(true);
    const body = { identifier: "rence", code: "7K3M-Q9TD-2WXA-H5RB", newPassword: "lemontree42" };
    expect(RecoverRequestSchema.safeParse({ ...body, code: "A".repeat(r.codeInputMax) }).success).toBe(true);
    expect(RecoverRequestSchema.safeParse({ ...body, code: "A".repeat(r.codeInputMax + 1) }).success).toBe(false);
    expect(RecoverRequestSchema.safeParse({ ...body, identifier: "a".repeat(r.identifierMax) }).success).toBe(true);
    expect(RecoverRequestSchema.safeParse({ ...body, identifier: "a".repeat(r.identifierMax + 1) }).success).toBe(false);
    expect(Object.keys(RecoverRequestSchema.shape)).toEqual(r.fields.recoverBody);
    expect(Object.keys(RecoveryCodesStatusSchema.shape)).toEqual(r.fields.status);
    expect(Object.keys(CreatedRecoveryCodesSchema.shape)).toEqual(r.fields.created);
    expect(Object.keys(CreateRecoveryCodesRequestSchema.shape)).toEqual(r.fields.createBody);
    expect(Object.keys(RecoverResultSchema.shape)).toEqual(r.fields.recovered);
  });

  it("parses the status and the created set; the status never carries codes", () => {
    const status = RecoveryCodesStatusSchema.parse({ total: 10, remaining: 8, createdAt: "2026-12-09T03:00:00.000Z", codes: CODES });
    expect(status).toEqual({ total: 10, remaining: 8, createdAt: "2026-12-09T03:00:00.000Z" });
    expect(RecoveryCodesStatusSchema.parse({ total: 0, remaining: 0, createdAt: null }).createdAt).toBeNull();
    expect(CreatedRecoveryCodesSchema.safeParse({ codes: CODES, createdAt: "2026-12-09T03:00:00.000Z" }).success).toBe(true);
    expect(CreatedRecoveryCodesSchema.safeParse({ codes: CODES.slice(1), createdAt: "2026-12-09T03:00:00.000Z" }).success).toBe(false);
    expect(RecoverResultSchema.parse({ remaining: 3 })).toEqual({ remaining: 3 });
    expect(CreateRecoveryCodesRequestSchema.safeParse({ currentPassword: "" }).success).toBe(false);
  });

  it("the recover body: trimmed identifier, a code of at most 32, signup's password rule", () => {
    const ok = { identifier: " rence ", code: "7K3M-Q9TD-2WXA-H5RB", newPassword: "lemontree42" };
    expect(RecoverRequestSchema.parse(ok).identifier).toBe("rence");
    expect(RecoverRequestSchema.safeParse({ ...ok, code: "x".repeat(33) }).success).toBe(false);
    expect(RecoverRequestSchema.safeParse({ ...ok, newPassword: "nonumber" }).success).toBe(false);
    expect(RecoverRequestSchema.safeParse({ ...ok, identifier: "   " }).success).toBe(false);
  });

  it("the key, its log label and the invalidation", () => {
    expect(qk.recoveryCodes(U)).toEqual(["u", U, "recovery-codes"]);
    expect(resourceOf(qk.recoveryCodes(U))).toBe("recoveryCodes");
    expect(invalidationsFor("recovery-codes", U)).toEqual([qk.recoveryCodes(U)]);
  });
});

describe("create: the codes never enter the cache, storage or logs", () => {
  it("after a create, no query or mutation cache entry holds a code", async () => {
    const qc = testClient();
    const storage = { setItem: vi.fn(), getItem: vi.fn(), removeItem: vi.fn(), clear: vi.fn() };
    vi.stubGlobal("localStorage", storage);
    vi.stubGlobal("sessionStorage", storage);
    const logs = (["log", "info", "warn", "error", "debug"] as const).map((k) => vi.spyOn(console, k).mockImplementation(() => undefined));

    const api = vi.mocked(userApi);
    api.getRecoveryCodes.mockResolvedValue(okResult({ total: 0, remaining: 0, createdAt: null }) as never);
    const status = new QueryObserver(qc, recoveryCodesSpec(U));
    const unsubscribe = status.subscribe(() => undefined);
    await flush();
    expect(api.getRecoveryCodes).toHaveBeenCalledTimes(1);

    api.createRecoveryCodes.mockResolvedValueOnce(okResult({ codes: CODES, createdAt: "2026-12-09T03:00:00.000Z" }) as never);
    api.getRecoveryCodes.mockResolvedValue(okResult({ total: 10, remaining: 10, createdAt: "2026-12-09T03:00:00.000Z" }) as never);
    const m = new MutationObserver(qc, createRecoveryCodesOptions(qc, U));
    const result = await m.mutate({ currentPassword: "lemontree42" });

    // The caller gets the codes; the count was refetched, not patched with the response.
    expect(result.codes).toEqual(CODES);
    expect(api.getRecoveryCodes).toHaveBeenCalledTimes(2);
    expect(qc.getQueryData(qk.recoveryCodes(U))).toEqual({ total: 10, remaining: 10, createdAt: "2026-12-09T03:00:00.000Z" });

    m.reset();
    await flush();
    const cache = JSON.stringify({
      queries: qc.getQueryCache().getAll().map((q) => q.state),
      mutations: qc.getMutationCache().getAll().map((x) => x.state),
    });
    for (const code of CODES) expect(cache).not.toContain(code);
    expect(cache).not.toContain("lemontree42");
    expect(storage.setItem).not.toHaveBeenCalled();
    for (const spy of logs) expect(JSON.stringify(spy.mock.calls)).not.toContain("7K3M");
    unsubscribe();
  });
});
