"use client";
import { useState } from "react";
import { Loader2 } from "lucide-react";
import { Button } from "@/app/components/ui/button";
import { Badge } from "@/app/components/ui/display";
import { VERIFY_SETTINGS_COPY, verifyRowState } from "@/lib/emailVerify";
import { useEmailVerification, useResendEmailVerification } from "@/lib/query/emailVerification";
import { ApiError } from "@/lib/query/unwrap";
import { isUserFacing } from "@/lib/apiClient";

/**
 * FEAT-13: under Settings' read-only Email field. "Confirmed", or "Not confirmed" with "Send confirmation
 * link" (the same resend route as the banner; its answer shows as the status line). Hidden while the status is
 * unknown (loading, or a backend without the route).
 */
export default function EmailVerifyRow() {
  const status = useEmailVerification();
  const resend = useResendEmailVerification();
  const [note, setNote] = useState<{ tone: "ok" | "error"; text: string } | null>(null);
  const state = verifyRowState(status.data);
  if (state === "hidden") return null;

  const onSend = () => {
    setNote(null);
    resend.mutate(undefined, {
      onSuccess: ({ message }) => setNote({ tone: "ok", text: message }),
      onError: (error) =>
        setNote({
          tone: "error",
          text:
            error instanceof ApiError && isUserFacing(error.failure)
              ? error.failure.message
              : "Couldn't send the link. Try again in a minute.",
        }),
    });
  };

  return (
    <div data-email-verify-row className="-mt-2 flex flex-col gap-2">
      <div className="flex flex-wrap items-center gap-3">
        {state === "confirmed" ? (
          <Badge tone="done">{VERIFY_SETTINGS_COPY.confirmed}</Badge>
        ) : (
          <Badge>{VERIFY_SETTINGS_COPY.notConfirmed}</Badge>
        )}
        {state === "unconfirmed" ? (
          <Button
            type="button"
            size="sm"
            variant="secondary"
            onClick={onSend}
            disabled={resend.isPending}
            aria-busy={resend.isPending || undefined}
          >
            {resend.isPending ? <Loader2 aria-hidden="true" className="animate-spin" /> : null}
            {resend.isPending ? VERIFY_SETTINGS_COPY.sending : VERIFY_SETTINGS_COPY.send}
          </Button>
        ) : null}
      </div>
      <p role="status" aria-live="polite" className={note?.tone === "error" ? "text-sm leading-5 text-error" : "text-sm leading-5 text-success"}>
        {note?.text ?? ""}
      </p>
    </div>
  );
}
