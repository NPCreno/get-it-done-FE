"use client";
import { useState } from "react";
import { Button } from "@/app/components/ui/button";
import { useFormState } from "@/app/context/FormProvider";
import type { ToastController } from "@/hooks/toastController";
import { recoveryCodesDemo, useRecoveryCodes } from "@/lib/query/recoveryCodes";
import {
  RECOVERY_SECTION_ID,
  RECOVERY_SETTINGS_COPY as COPY,
  hasRecoverySet,
  recoveryCodesLow,
  recoveryStatusText,
} from "@/lib/recoveryCodes";
import { cn } from "@/lib/utils";
import RecoveryCodesDialog from "./RecoveryCodesDialog";
import { SettingsSection } from "./SettingsSection";

/**
 * FEAT-12 (plan 68b §3): Settings → "Recovery codes", in the security area after Password. The status line is
 * "Not set up. …" or "7 of 10 left · created 9 Dec 2026" (amber at 2 or fewer), and the button creates a set
 * ("Create new codes" once one exists; the dialog warns that the old codes stop working). With a fake transport
 * installed (`/demo`) it shows "Not set up", the button is disabled, and nothing is requested.
 */
export default function RecoveryCodesSection({ toast }: { toast: ToastController }) {
  const demo = recoveryCodesDemo();
  const status = useRecoveryCodes();
  const { userData } = useFormState();
  const [open, setOpen] = useState(false);

  const data = demo ? undefined : status.data;
  const hasSet = hasRecoverySet(data);
  const low = hasSet && recoveryCodesLow(data!.remaining);
  const loading = !demo && status.isPending;
  const failed = !demo && status.isError && !data;
  const line = loading ? " " : failed ? "Couldn't load your recovery codes." : recoveryStatusText(data);

  return (
    <SettingsSection
      id={RECOVERY_SECTION_ID}
      title={COPY.title}
      description="One-time codes that reset your password if you forget it."
    >
      <p className={cn("text-sm leading-5", low ? "font-bold text-warning" : "text-secondary")} aria-live="polite">
        {line}
      </p>
      <Button variant="secondary" className="self-start" disabled={demo || loading} onClick={() => setOpen(true)}>
        {hasSet ? COPY.createNew : COPY.create}
      </Button>
      {open ? (
        <RecoveryCodesDialog
          replacing={hasSet}
          username={userData?.username ?? ""}
          onClose={() => setOpen(false)}
          onDone={() => {
            setOpen(false);
            toast.success(COPY.doneToast);
          }}
        />
      ) : null}
    </SettingsSection>
  );
}
