"use client";
import { useRef, useState } from "react";
import { useFocusOnFailure } from "@/app/components/auth/authHooks";
import { DialogClose } from "@/app/components/shadcn/dialog";
import { passwordHint } from "@/app/components/auth/authCopy";
import { PasswordField } from "@/app/components/auth/PasswordField";
import { Button } from "@/app/components/ui/button";
import { InlineAlert } from "@/app/components/ui/display";
import { Dialog } from "@/app/components/ui/overlay";
import type { ToastController } from "@/hooks/toastController";
import { usePreferences, useChangePassword } from "@/lib/query/preferences";
import { useIdentities } from "@/lib/query/identities";
import { requestPasswordResetEmail } from "@/app/api/userRequests";
import { useFormState } from "@/app/context/FormProvider";
import { PASSWORDLESS_COPY } from "@/lib/socialSignIn";
import { settled } from "@/lib/query/unwrap";
import { accountErrorText } from "./AccountSection";
import { SETTINGS_COPY, passwordChangedText } from "./settingsCopy";
import { SettingsSection } from "./SettingsSection";

const COPY = SETTINGS_COPY.password;

/** What stops the change-password form before it is sent, or null. The new password follows the signup rule. */
export function passwordFormError(current: string, next: string): string | null {
  if (!current) return "Enter your current password.";
  const hint = passwordHint(next, true);
  if (hint && hint.tone === "error") return hint.text;
  return null;
}

/**
 * Board 11 "Password": "Last changed in August." from `passwordChangedAt` ("Not changed since you signed up."
 * when null), and "Change password", which opens the kit dialog.
 */
export default function PasswordSection({ toast }: { toast: ToastController }) {
  const prefs = usePreferences();
  const identities = useIdentities();
  const [open, setOpen] = useState(false);
  // FEAT-04a: an account made with Google or Discord has no password: the reset email sets the first one.
  if (identities.data?.hasPassword === false) return <SetPasswordByEmail toast={toast} />;
  const description = prefs.data ? passwordChangedText(prefs.data.passwordChangedAt) : " ";
  return (
    <SettingsSection id="settings-password" title={COPY.title} description={description}>
      <Button variant="secondary" className="self-start" onClick={() => setOpen(true)}>
        {COPY.button}
      </Button>
      {open ? (
        <ChangePasswordDialog
          onClose={() => setOpen(false)}
          onDone={() => {
            setOpen(false);
            toast.success(COPY.done);
          }}
        />
      ) : null}
    </SettingsSection>
  );
}

/**
 * FEAT-04a: no current password to give, so the first password comes from the reset email (FEAT-02), which
 * proves the inbox; the reset sets the account's `hasPassword`. Sent to the account's own email only.
 */
function SetPasswordByEmail({ toast }: { toast: ToastController }) {
  const { userData } = useFormState();
  const [pending, setPending] = useState(false);
  const send = async () => {
    if (!userData?.email || pending) return;
    setPending(true);
    const r = await requestPasswordResetEmail({ email: userData.email });
    setPending(false);
    if (r.ok) toast.success(PASSWORDLESS_COPY.linkSent);
    else toast.error(r.message);
  };
  return (
    <SettingsSection id="settings-password" title={COPY.title} description={PASSWORDLESS_COPY.passwordDescription}>
      <Button
        variant="secondary"
        className="self-start"
        disabled={pending || !userData?.email}
        aria-busy={pending || undefined}
        onClick={() => void send()}
      >
        {PASSWORDLESS_COPY.setPassword}
      </Button>
    </SettingsSection>
  );
}

/**
 * "Change your password": the current and the new password (R2's field, with its live length hint on the new
 * one), Cancel / "Change password". An error shows in an inline alert that takes focus; success closes it.
 * Mounted only while open, so the typed passwords never outlive it.
 */
export function ChangePasswordDialog({ onClose, onDone }: { onClose: () => void; onDone: () => void }) {
  const change = useChangePassword();
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [nextTouched, setNextTouched] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // Focus the alert after each failure (an effect: it also runs while the tab is in the background).
  const [failures, setFailures] = useState(0);
  const alertRef = useFocusOnFailure(failures);
  const currentRef = useRef<HTMLInputElement>(null);

  const showError = (text: string) => {
    setError(text);
    setFailures((n) => n + 1);
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (change.isPending) return;
    setNextTouched(true);
    const invalid = passwordFormError(current, next);
    if (invalid) return showError(invalid);
    setError(null);
    const r = await settled(change.mutateAsync({ currentPassword: current, newPassword: next }));
    if (r.ok) onDone();
    else showError(accountErrorText(r.failure));
  };

  return (
    <Dialog
      open
      onOpenChange={(o) => {
        if (!o) onClose();
      }}
      title={COPY.dialogTitle}
      initialFocusRef={currentRef}
    >
      <form className="flex flex-col gap-4" noValidate onSubmit={submit}>
        {error ? (
          <InlineAlert ref={alertRef} tone="error" tabIndex={-1}>
            {error}
          </InlineAlert>
        ) : null}
        <PasswordField
          ref={currentRef}
          label={COPY.current}
          name="currentPassword"
          autoComplete="current-password"
          value={current}
          onChange={(e) => setCurrent(e.target.value)}
        />
        <PasswordField
          label={COPY.next}
          name="newPassword"
          autoComplete="new-password"
          value={next}
          onChange={(e) => setNext(e.target.value)}
          onBlur={() => setNextTouched(true)}
          hint={passwordHint(next, nextTouched)}
        />
        <div className="mt-2 flex flex-wrap justify-end gap-2">
          <DialogClose asChild>
            <Button variant="ghost">{COPY.cancel}</Button>
          </DialogClose>
          <Button type="submit" disabled={change.isPending}>
            {COPY.submit}
          </Button>
        </div>
      </form>
    </Dialog>
  );
}
