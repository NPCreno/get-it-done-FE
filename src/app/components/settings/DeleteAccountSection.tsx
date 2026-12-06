"use client";
import { useRef, useState } from "react";
import { useFocusOnFailure } from "@/app/components/auth/authHooks";
import { DialogClose } from "@/app/components/shadcn/dialog";
import { PasswordField } from "@/app/components/auth/PasswordField";
import { Button } from "@/app/components/ui/button";
import { InlineAlert } from "@/app/components/ui/display";
import { Dialog } from "@/app/components/ui/overlay";
import { logOutAndLeave } from "@/lib/logOut";
import { useDeleteAccount } from "@/lib/query/preferences";
import { settled } from "@/lib/query/unwrap";
import { accountErrorText } from "./AccountSection";
import { SETTINGS_COPY } from "./settingsCopy";
import { SettingsSection } from "./SettingsSection";

const COPY = SETTINGS_COPY.deleteAccount;

/** Board 11 "Delete account": the body as drawn and the destructive button, which opens the confirm dialog. */
export default function DeleteAccountSection() {
  const [open, setOpen] = useState(false);
  return (
    <SettingsSection id="settings-delete" title={COPY.title} description={COPY.description}>
      <p className="max-w-[56ch] text-sm leading-5 text-secondary">{COPY.body}</p>
      <Button variant="destructive" className="self-start" onClick={() => setOpen(true)}>
        {COPY.button}
      </Button>
      {open ? <DeleteAccountDialog onClose={() => setOpen(false)} /> : null}
    </SettingsSection>
  );
}

/**
 * "Delete your account?" (proposed copy): the 30-day sentence, the password, "Keep my account" (focused first,
 * so Enter never deletes) and the destructive "Delete account". A wrong password shows in an inline alert that
 * takes focus. Success logs out and goes to `/`.
 */
export function DeleteAccountDialog({ onClose, leave = logOutAndLeave }: { onClose: () => void; leave?: () => Promise<void> }) {
  const del = useDeleteAccount();
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const keepRef = useRef<HTMLButtonElement>(null);
  // Focus the alert after each failure (an effect: it also runs while the tab is in the background).
  const [failures, setFailures] = useState(0);
  const alertRef = useFocusOnFailure(failures);

  const showError = (text: string) => {
    setError(text);
    setFailures((n) => n + 1);
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (del.isPending) return;
    if (!password) return showError("Enter your password to delete your account.");
    setError(null);
    const r = await settled(del.mutateAsync({ password }));
    if (r.ok) await leave();
    else showError(accountErrorText(r.failure));
  };

  return (
    <Dialog
      open
      onOpenChange={(o) => {
        if (!o && !del.isPending) onClose();
      }}
      title={COPY.dialogTitle}
      description={COPY.dialogBody}
      initialFocusRef={keepRef}
    >
      <form className="flex flex-col gap-4" noValidate onSubmit={submit}>
        {error ? (
          <InlineAlert ref={alertRef} tone="error" tabIndex={-1}>
            {error}
          </InlineAlert>
        ) : null}
        <PasswordField
          label={COPY.password}
          name="password"
          autoComplete="current-password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
        />
        <div className="mt-2 flex flex-wrap justify-end gap-2">
          <DialogClose asChild>
            <Button ref={keepRef} variant="ghost">
              {COPY.keep}
            </Button>
          </DialogClose>
          <Button type="submit" variant="destructive" disabled={del.isPending}>
            {COPY.confirm}
          </Button>
        </div>
      </form>
    </Dialog>
  );
}
