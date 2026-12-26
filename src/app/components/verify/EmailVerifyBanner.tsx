"use client";
import { useState } from "react";
import { Loader2, MailCheck } from "lucide-react";
import { Button } from "@/app/components/ui/button";
import { VERIFY_BANNER_COPY, showVerifyBanner } from "@/lib/emailVerify";
import { useEmailVerification, useResendEmailVerification } from "@/lib/query/emailVerification";
import { ApiError } from "@/lib/query/unwrap";
import { isUserFacing } from "@/lib/apiClient";

/**
 * FEAT-13: a quiet banner above every signed-in page while the account's email is not confirmed. It never
 * blocks anything (an unconfirmed account works as before). "Resend link" asks the BE for a new link; its answer
 * (sent, already confirmed, or the 3-an-hour wait) shows as the banner's status line.
 */
export default function EmailVerifyBanner({ email }: { email?: string | null }) {
  const status = useEmailVerification();
  const resend = useResendEmailVerification();
  const [note, setNote] = useState<{ tone: "ok" | "error"; text: string } | null>(null);

  if (!showVerifyBanner(status.data)) return null;

  const onResend = () => {
    setNote(null);
    resend.mutate(undefined, {
      onSuccess: ({ message }) => setNote({ tone: "ok", text: message || VERIFY_BANNER_COPY.title }),
      onError: (error) => {
        const text =
          error instanceof ApiError && isUserFacing(error.failure)
            ? error.failure.message
            : "Couldn't send the link. Try again in a minute.";
        setNote({ tone: "error", text });
      },
    });
  };

  return (
    <div
      data-email-verify-banner
      className="mb-5 grid grid-cols-[24px_minmax(0,1fr)] items-start gap-3 rounded-control border border-border bg-accent-subtle px-4 py-3.5 font-body text-primary md:grid-cols-[24px_minmax(0,1fr)_auto] md:items-center"
    >
      <MailCheck aria-hidden="true" strokeWidth={2} className="mt-0.5 size-6 text-accent-text md:mt-0" />
      <div className="min-w-0">
        <p className="text-[15px] font-bold leading-5">{VERIFY_BANNER_COPY.title}</p>
        <p className="text-sm leading-5 text-secondary">{VERIFY_BANNER_COPY.text(email)}</p>
        <p role="status" aria-live="polite" className={note?.tone === "error" ? "text-sm leading-5 text-error" : "text-sm leading-5 text-success"}>
          {note?.text ?? ""}
        </p>
      </div>
      <Button
        type="button"
        size="sm"
        variant="secondary"
        className="col-span-2 md:col-span-1"
        onClick={onResend}
        disabled={resend.isPending}
        aria-busy={resend.isPending || undefined}
      >
        {resend.isPending ? <Loader2 aria-hidden="true" className="animate-spin" /> : null}
        {resend.isPending ? VERIFY_BANNER_COPY.sending : VERIFY_BANNER_COPY.resend}
      </Button>
    </div>
  );
}
