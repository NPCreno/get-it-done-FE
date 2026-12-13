"use client";
import React, { useState } from "react";
import Link from "next/link";
import { useFormik } from "formik";
import * as yup from "yup";
import { ArrowLeft, Loader2 } from "lucide-react";
import { Button } from "@/app/components/ui/button";
import { TextField } from "@/app/components/ui/field";
import { InlineAlert } from "@/app/components/ui/display";
import type { SendOutcome } from "@/lib/emailReset";
import { cn } from "@/lib/utils";
import WakeHint from "./WakeHint";
import { AUTH_TEXT_LINK, AuthTitle } from "./AuthLayout";
import { EMAIL_HINT, FORGOT_COPY, forgotSentMessage } from "./authCopy";
import { useFocusFirstInvalid, useFocusOnFailure, useNextAwareHref } from "./authHooks";

const schema = yup.object({
  email: yup.string().required("Email is required").matches(/^[^\s@]+@[^\s@]+\.[^\s@]+$/, EMAIL_HINT),
});

/**
 * R2 forgot password by email (board 06). FEAT-02 (plan 69b §2): the "Email me a link" tab of `/forgot-password`,
 * with a real `onSend` (the BFF `/api/auth/password-reset/request`). Board 06 draws only the sent state (success
 * alert, secondary "Send the link again"); before the first send the button is primary "Send the link".
 * `onSend` says what happened: sent (the alert, which says to check spam), an error sentence (a 429's wait
 * message), or "unavailable" (a 503: the parent switches to the code tab, so this view shows nothing more).
 */
export default function ForgotPasswordView({
  onSend,
  preview,
}: {
  onSend: (email: string) => Promise<SendOutcome>;
  /** `/dev/auth` only: start in the drawn state, and never send. */
  preview?: { email: string; sentTo: string | null; error?: string };
}) {
  const [sentTo, setSentTo] = useState<string | null>(preview?.sentTo ?? null);
  const [error, setError] = useState(preview?.error ?? "");
  const [failures, setFailures] = useState(0);
  const alertRef = useFocusOnFailure(failures);
  const loginHref = useNextAwareHref("/login");
  const formik = useFormik({
    initialValues: { email: preview?.email ?? "" },
    validationSchema: schema,
    onSubmit: async ({ email }) => {
      if (preview) return;
      setError("");
      const outcome = await onSend(email.trim());
      if (outcome.kind === "sent") {
        setSentTo(email.trim());
      } else if (outcome.kind === "error") {
        setError(outcome.message);
        setFailures((n) => n + 1);
      }
    },
  });
  const formRef = useFocusFirstInvalid(formik.submitCount, formik.isSubmitting, formik.isValid);
  const pending = formik.isSubmitting;

  return (
    <>
      <AuthTitle title={FORGOT_COPY.title} subtitle={FORGOT_COPY.subtitle} />
      {error ? (
        <InlineAlert ref={alertRef} tabIndex={-1} tone="error">
          {error}
        </InlineAlert>
      ) : sentTo ? (
        <InlineAlert tone="success">{forgotSentMessage(sentTo)}</InlineAlert>
      ) : null}
      <form ref={formRef} noValidate className="flex flex-col gap-4" onSubmit={formik.handleSubmit}>
        <TextField
          label={FORGOT_COPY.email}
          name="email"
          type="email"
          autoComplete="email"
          value={formik.values.email}
          onChange={formik.handleChange}
          onBlur={formik.handleBlur}
          error={formik.touched.email ? formik.errors.email : undefined}
          disabled={pending}
        />
        <Button
          type="submit"
          size="lg"
          variant={sentTo ? "secondary" : "primary"}
          className="mt-2 w-full"
          disabled={pending}
          aria-busy={pending || undefined}
        >
          {pending ? <Loader2 aria-hidden="true" className="animate-spin" /> : null}
          {sentTo ? FORGOT_COPY.sendAgain : FORGOT_COPY.send}
        </Button>
        {/* UX-03: a cold start can take up to a minute; say so after 5 s. */}
        <WakeHint pending={pending} />
      </form>
      <Link href={loginHref} className={cn("gap-1.5 text-sm leading-5", AUTH_TEXT_LINK)}>
        <ArrowLeft aria-hidden="true" strokeWidth={2} className="size-4" />
        {FORGOT_COPY.back}
      </Link>
    </>
  );
}
