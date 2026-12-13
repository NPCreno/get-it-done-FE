import { localParts } from "./whenLabel";

/**
 * FEAT-12 (plan 68b): the pure rules behind recovery codes on the FE. No DOM, no storage of codes, no logging,
 * so `__tests__/recoveryCodes.test.ts` can pin them.
 */

/* ------------------------------------------------------------------ the code input */

/** The BE's alphabet (68a §4): Crockford base32, no I, L, O or U. */
const CROCKFORD = /^[0-9A-HJKMNP-TV-Z]{16}$/;

/**
 * What the person typed, as the BE will read it: uppercase, spaces and dashes removed, and the letters people
 * mistake for digits mapped back (O → 0, I and L → 1). The BE normalises again; this only decides whether the
 * field is valid and what is sent.
 */
export function normalizeRecoveryCode(input: string): string {
  return input
    .toUpperCase()
    .replace(/[\s-]+/g, "")
    .replace(/O/g, "0")
    .replace(/[IL]/g, "1");
}

/** "7K3MQ9TD2WXAH5RB" → "7K3M-Q9TD-2WXA-H5RB" (any other length is grouped the same way). */
export function formatRecoveryCode(code: string): string {
  return (code.match(/.{1,4}/g) ?? []).join("-");
}

/** True for a whole, well-formed code after normalising. */
export function isRecoveryCode(input: string): boolean {
  return CROCKFORD.test(normalizeRecoveryCode(input));
}

/* ------------------------------------------------------------------ the reset form */

export const RECOVERY_COPY = {
  title: "Reset your password",
  subtitle: "Use one of the recovery codes you saved.",
  identifier: "Username or email",
  code: "Recovery code",
  codeHint: "16 letters and numbers, like XXXX-XXXX-XXXX-XXXX.",
  password: "New password",
  confirm: "Confirm new password",
  submit: "Reset password",
  smallPrint: "No recovery codes? You can't reset your password without them yet.",
  /** FEAT-02: with the email tab there, "No recovery codes? Email me a link instead." ("Email me a link" links to it). */
  smallPrintEmailLead: "No recovery codes?",
  smallPrintEmailAction: "Email me a link",
  smallPrintEmailTail: "instead.",
  back: "Back to log in",
} as const;

export const RECOVERY_ERRORS = {
  identifier: "Enter your username or email.",
  codeMissing: "Enter one of your recovery codes.",
  codeShape: "A recovery code has 16 letters and numbers, like 7K3M-Q9TD-2WXA-H5RB.",
  confirmMissing: "Type the new password again.",
  confirmMismatch: "The passwords don't match.",
} as const;

export interface RecoveryFormValues {
  identifier: string;
  code: string;
  newPassword: string;
  confirmPassword: string;
}

export type RecoveryFormErrors = Partial<Record<keyof RecoveryFormValues, string>>;

/** The field order, so a failed submit focuses the first invalid one. */
export const RECOVERY_FIELDS = ["identifier", "code", "newPassword", "confirmPassword"] as const;

/**
 * The reset form's validation. `passwordError` is the signup rule (the caller passes R2's `passwordHint` text);
 * it is injected so this file stays free of yup. Empty object = valid.
 */
export function validateRecoveryForm(
  values: RecoveryFormValues,
  passwordError: (password: string) => string | null
): RecoveryFormErrors {
  const errors: RecoveryFormErrors = {};
  if (!values.identifier.trim()) errors.identifier = RECOVERY_ERRORS.identifier;
  if (!values.code.trim()) errors.code = RECOVERY_ERRORS.codeMissing;
  else if (!isRecoveryCode(values.code)) errors.code = RECOVERY_ERRORS.codeShape;
  const pw = passwordError(values.newPassword);
  if (pw) errors.newPassword = pw;
  if (!values.confirmPassword) errors.confirmPassword = RECOVERY_ERRORS.confirmMissing;
  else if (values.confirmPassword !== values.newPassword) errors.confirmPassword = RECOVERY_ERRORS.confirmMismatch;
  return errors;
}

/** The body the form posts to `/api/auth/recover`: the identifier trimmed, the code normalised and grouped. */
export function recoverRequestBody(values: RecoveryFormValues): { identifier: string; code: string; newPassword: string } {
  return {
    identifier: values.identifier.trim(),
    code: formatRecoveryCode(normalizeRecoveryCode(values.code)),
    newPassword: values.newPassword,
  };
}

/** Where a successful reset goes: the login page, which then shows the success alert with the codes left. */
export function recoverySuccessHref(remaining: number): string {
  const left = Number.isInteger(remaining) && remaining >= 0 ? remaining : 0;
  return `/login?reset=1&left=${left}`;
}

/* ------------------------------------------------------------------ the login success alert */

export const RESET_DONE = "Password changed. Sign in with your new password.";

const codesWord = (n: number) => (n === 1 ? "recovery code" : "recovery codes");

/**
 * The login page's success alert after a reset (`?reset=1&left=N`), or null. When N ≤ 2 it adds how many codes
 * are left. A missing or malformed `left` shows only the first sentence.
 */
export function resetNoticeText(reset: string | null, left: string | null): string | null {
  if (reset !== "1") return null;
  const n = left !== null && /^\d{1,2}$/.test(left) ? Number(left) : null;
  if (n === null || n > 2) return RESET_DONE;
  return `${RESET_DONE} You have ${n} ${codesWord(n)} left. Create new ones in Settings.`;
}

/* ------------------------------------------------------------------ Settings */

export const RECOVERY_SETTINGS_COPY = {
  title: "Recovery codes",
  notSetUp: "Not set up. Without recovery codes you can't reset a forgotten password.",
  create: "Create recovery codes",
  createNew: "Create new codes",
  replaceWarning: "Your old codes will stop working.",
  dialogTitle: "Create recovery codes",
  dialogTitleNew: "Create new recovery codes",
  passwordIntro: "Enter your password to create a set of 10 codes.",
  current: "Current password",
  cancel: "Cancel",
  submit: "Create codes",
  codesTitle: "Save your recovery codes",
  explain: "Each code works once. We can't show these again.",
  copyAll: "Copy all",
  copied: "Copied",
  download: "Download .txt",
  saved: "I've saved these codes somewhere safe",
  done: "Done",
  doneToast: "Recovery codes saved.",
} as const;

/** Settings → Recovery codes' heading id: the nudge's "Set up" link lands on it. */
export const RECOVERY_SECTION_ID = "settings-recovery-codes";

export const RECOVERY_FILE_NAME = "get-it-done-recovery-codes.txt";

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

/** "9 Dec 2026", in the local zone. */
export function recoveryDate(at: string | Date, tz?: string): string {
  const p = localParts(at instanceof Date ? at : new Date(at), tz);
  return `${p.day} ${MONTHS[p.month - 1]} ${p.year}`;
}

/** At 2 or fewer codes left the status line is amber. */
export function recoveryCodesLow(remaining: number): boolean {
  return remaining <= 2;
}

/** True when there is a set (even a used-up one). */
export function hasRecoverySet(status: { total: number; createdAt: string | null } | undefined): boolean {
  return !!status && status.total > 0 && status.createdAt !== null;
}

/** "Not set up. …" or "7 of 10 left · created 9 Dec 2026". */
export function recoveryStatusText(
  status: { total: number; remaining: number; createdAt: string | null } | undefined,
  tz?: string
): string {
  if (!status || !hasRecoverySet(status)) return RECOVERY_SETTINGS_COPY.notSetUp;
  return `${status.remaining} of ${status.total} left · created ${recoveryDate(status.createdAt!, tz)}`;
}

/** The downloaded file: one line with the date and the username, a blank line, then one code per line. */
export function recoveryCodesFileText(codes: readonly string[], username: string, createdAt: string | Date, tz?: string): string {
  const who = username.trim() || "your account";
  return [`Get It Done recovery codes for ${who}, created ${recoveryDate(createdAt, tz)}`, "", ...codes, ""].join("\n");
}

/** "Copy all": the codes, one per line. */
export function recoveryCodesClipboardText(codes: readonly string[]): string {
  return codes.join("\n");
}

/* ------------------------------------------------------------------ the dialog's state */

export type RecoveryDialogState =
  | { step: "password" }
  | { step: "codes"; codes: readonly string[]; createdAt: string; saved: boolean };

export type RecoveryDialogAction =
  | { type: "created"; codes: readonly string[]; createdAt: string }
  | { type: "saved"; saved: boolean }
  | { type: "close" };

export const RECOVERY_DIALOG_START: RecoveryDialogState = { step: "password" };

/** Step 1 can always close. Step 2 closes only once "I've saved these codes" is ticked. */
export function canCloseRecoveryDialog(state: RecoveryDialogState): boolean {
  return state.step === "password" || state.saved;
}

/**
 * The dialog's state. `close` drops the codes (back to the start) only when closing is allowed; otherwise the
 * state is unchanged and the dialog stays open.
 */
export function recoveryDialogReducer(state: RecoveryDialogState, action: RecoveryDialogAction): RecoveryDialogState {
  switch (action.type) {
    case "created":
      return { step: "codes", codes: [...action.codes], createdAt: action.createdAt, saved: false };
    case "saved":
      return state.step === "codes" ? { ...state, saved: action.saved } : state;
    case "close":
      return canCloseRecoveryDialog(state) ? RECOVERY_DIALOG_START : state;
  }
}

/* ------------------------------------------------------------------ the dashboard nudge */

export const RECOVERY_NUDGE_KEY = "gid:recovery-nudge-dismissed";

export const RECOVERY_NUDGE_COPY = {
  text: "Save recovery codes so you can reset your password if you forget it.",
  setUp: "Set up",
  dismiss: "Not now",
} as const;

export interface NudgeStorage {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

/**
 * The dashboard card shows when the person has no usable codes, has not dismissed it on this device, and this
 * is not `/demo`. Unknown status (loading or failed) shows nothing. Storage that throws counts as dismissed.
 */
export function shouldShowRecoveryNudge(
  storage: NudgeStorage | null | undefined,
  demo: boolean,
  status: { remaining: number } | undefined
): boolean {
  if (demo || !storage || !status || status.remaining > 0) return false;
  try {
    return storage.getItem(RECOVERY_NUDGE_KEY) === null;
  } catch {
    return false;
  }
}

export function dismissRecoveryNudge(storage: NudgeStorage | null | undefined): void {
  try {
    storage?.setItem(RECOVERY_NUDGE_KEY, "1");
  } catch {
    /* storage unavailable: nothing to remember */
  }
}
