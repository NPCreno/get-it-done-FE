"use client";
import { useEffect, useReducer, useRef, useState } from "react";
import { Download } from "lucide-react";
import { useFocusOnFailure } from "@/app/components/auth/authHooks";
import { PasswordField } from "@/app/components/auth/PasswordField";
import { DialogClose } from "@/app/components/shadcn/dialog";
import { Button } from "@/app/components/ui/button";
import { Checkbox } from "@/app/components/ui/controls";
import { InlineAlert } from "@/app/components/ui/display";
import { Dialog } from "@/app/components/ui/overlay";
import { useCreateRecoveryCodes } from "@/lib/query/recoveryCodes";
import { settled } from "@/lib/query/unwrap";
import {
  RECOVERY_DIALOG_START,
  RECOVERY_FILE_NAME,
  RECOVERY_SETTINGS_COPY as COPY,
  canCloseRecoveryDialog,
  recoveryCodesClipboardText,
  recoveryCodesFileText,
  recoveryDialogReducer,
} from "@/lib/recoveryCodes";
import { accountErrorText } from "./AccountSection";

const COPIED_MS = 2000;

/** Selects the codes so the person can copy them by hand when the clipboard is refused. */
function selectNode(el: HTMLElement | null) {
  const selection = el ? window.getSelection() : null;
  if (!el || !selection) return;
  const range = document.createRange();
  range.selectNodeContents(el);
  selection.removeAllRanges();
  selection.addRange(range);
}

/** Saves the codes as a .txt through an object URL that is revoked at once. Nothing is uploaded or stored. */
function downloadText(name: string, text: string) {
  const url = URL.createObjectURL(new Blob([text], { type: "text/plain;charset=utf-8" }));
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

/**
 * FEAT-12 (plan 68b §3): step 1 asks for the current password (the BE's error copy as is); step 2 shows the 10
 * codes in a monospace 2 × 5 grid with "Copy all" and "Download .txt", and "Done" stays disabled until "I've
 * saved these codes somewhere safe" is ticked. Until then Esc and a click outside do nothing.
 *
 * The codes live in this component's state only (the mutation is reset as soon as they are copied into it, and
 * has `gcTime: 0`). The parent mounts this only while open, so closing drops them.
 */
export default function RecoveryCodesDialog({
  replacing,
  username,
  onClose,
  onDone,
}: {
  /** A set exists: the title says "new" and step 1 warns that the old codes stop working. */
  replacing: boolean;
  username: string;
  onClose: () => void;
  /** Closed from step 2 with "Done". */
  onDone: () => void;
}) {
  const create = useCreateRecoveryCodes();
  const [state, dispatch] = useReducer(recoveryDialogReducer, RECOVERY_DIALOG_START);
  const [current, setCurrent] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [failures, setFailures] = useState(0);
  const alertRef = useFocusOnFailure(failures);
  const currentRef = useRef<HTMLInputElement>(null);
  const gridRef = useRef<HTMLOListElement>(null);
  const [copyNote, setCopyNote] = useState("");
  const copyTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  const copyRef = useRef<HTMLButtonElement>(null);

  useEffect(() => () => clearTimeout(copyTimer.current), []);
  // Step 2 replaces the focused password field: move focus to "Copy all", inside the dialog.
  useEffect(() => {
    if (state.step === "codes") copyRef.current?.focus();
  }, [state.step]);

  const requestClose = (done: boolean) => {
    if (!canCloseRecoveryDialog(state)) return;
    dispatch({ type: "close" });
    if (done) onDone();
    else onClose();
  };

  const showError = (text: string) => {
    setError(text);
    setFailures((n) => n + 1);
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (create.isPending) return;
    if (!current) return showError("Enter your current password.");
    setError(null);
    const r = await settled(create.mutateAsync({ currentPassword: current }));
    // The codes go into this component's state only; the mutation forgets them now.
    create.reset();
    if (!r.ok) return showError(accountErrorText(r.failure));
    setCurrent("");
    dispatch({ type: "created", codes: r.data.codes, createdAt: r.data.createdAt });
  };

  const copyAll = async () => {
    if (state.step !== "codes") return;
    clearTimeout(copyTimer.current);
    try {
      await navigator.clipboard.writeText(recoveryCodesClipboardText(state.codes));
      setCopyNote(COPY.copied);
      copyTimer.current = setTimeout(() => setCopyNote(""), COPIED_MS);
    } catch {
      selectNode(gridRef.current);
      setCopyNote("Couldn't copy automatically. The codes are selected: press Ctrl+C (⌘C on a Mac) to copy them.");
    }
  };

  const download = () => {
    if (state.step !== "codes") return;
    downloadText(RECOVERY_FILE_NAME, recoveryCodesFileText(state.codes, username, state.createdAt));
  };

  return (
    <Dialog
      open
      onOpenChange={(o) => {
        if (!o) requestClose(false);
      }}
      title={state.step === "codes" ? COPY.codesTitle : replacing ? COPY.dialogTitleNew : COPY.dialogTitle}
      description={
        state.step === "codes" ? COPY.explain : replacing ? `${COPY.replaceWarning} ${COPY.passwordIntro}` : COPY.passwordIntro
      }
      initialFocusRef={state.step === "password" ? currentRef : undefined}
      className="max-w-lg p-4 sm:p-6"
    >
      {state.step === "password" ? (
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
          <div className="mt-2 flex flex-wrap justify-end gap-2">
            <DialogClose asChild>
              <Button variant="ghost">{COPY.cancel}</Button>
            </DialogClose>
            <Button type="submit" disabled={create.isPending} aria-busy={create.isPending || undefined}>
              {COPY.submit}
            </Button>
          </div>
        </form>
      ) : (
        <div className="flex flex-col gap-4">
          <ol
            ref={gridRef}
            aria-label="Your 10 recovery codes"
            className="grid grid-cols-2 gap-x-3 gap-y-2 rounded-field border border-border bg-surface-sunken p-3 font-mono text-[12px] leading-5 tracking-[.02em] text-primary min-[400px]:text-[13px] sm:gap-x-6 sm:p-4 sm:text-sm"
          >
            {state.codes.map((code) => (
              <li key={code} className="whitespace-nowrap text-center">
                {code}
              </li>
            ))}
          </ol>
          <div className="flex flex-wrap items-center gap-2">
            <Button ref={copyRef} variant="secondary" size="sm" onClick={() => void copyAll()}>
              {COPY.copyAll}
            </Button>
            <Button variant="secondary" size="sm" onClick={download}>
              <Download aria-hidden="true" strokeWidth={2} />
              {COPY.download}
            </Button>
            <span role="status" aria-live="polite" aria-atomic="true" className="text-sm leading-5 text-secondary">
              {copyNote}
            </span>
          </div>
          <Checkbox
            label={COPY.saved}
            name="recoveryCodesSaved"
            checked={state.saved}
            onChange={(e) => dispatch({ type: "saved", saved: e.target.checked })}
          />
          <div className="flex justify-end">
            <Button disabled={!state.saved} onClick={() => requestClose(true)}>
              {COPY.done}
            </Button>
          </div>
        </div>
      )}
    </Dialog>
  );
}
