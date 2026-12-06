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
  const [open, setOpen] = useState(false);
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
