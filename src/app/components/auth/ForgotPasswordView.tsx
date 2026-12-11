"use client";
import React, { useState } from "react";
import Link from "next/link";
import { useFormik } from "formik";
import * as yup from "yup";
import { ArrowLeft } from "lucide-react";
import { Button } from "@/app/components/ui/button";
import { TextField } from "@/app/components/ui/field";
import { InlineAlert } from "@/app/components/ui/display";
import { cn } from "@/lib/utils";
import { AUTH_TEXT_LINK, AuthTitle } from "./AuthLayout";
import { EMAIL_HINT, FORGOT_COPY, forgotSentMessage } from "./authCopy";
import { useFocusFirstInvalid, useNextAwareHref } from "./authHooks";

const schema = yup.object({
  email: yup.string().required("Email is required").matches(/^[^\s@]+@[^\s@]+\.[^\s@]+$/, EMAIL_HINT),
});

/**
 * R2 forgot password by email (board 06), built as drawn but unused: since FEAT-12 `/forgot-password` shows
 * `RecoveryResetView` (recovery codes). Kept for FEAT-02's email reset, which passes the real `onSend`;
 * `/dev/auth?page=forgot-email` shows it in development.
 * Board 06 draws only the sent state (success alert, secondary "Send the link again"); before the first
 * send the button is primary "Send the link".
 */
export default function ForgotPasswordView({
  onSend,
  preview,
}: {
  onSend?: (email: string) => Promise<void>;
  /** `/dev/auth` only: start in the drawn state. */
  preview?: { email: string; sentTo: string | null };
}) {
  const [sentTo, setSentTo] = useState<string | null>(preview?.sentTo ?? null);
  const loginHref = useNextAwareHref("/login");
  const formik = useFormik({
    initialValues: { email: preview?.email ?? "" },
    validationSchema: schema,
    onSubmit: async ({ email }) => {
      await onSend?.(email);
      setSentTo(email);
    },
  });
  const formRef = useFocusFirstInvalid(formik.submitCount, formik.isSubmitting, formik.isValid);

  return (
    <>
      <AuthTitle title={FORGOT_COPY.title} subtitle={FORGOT_COPY.subtitle} />
      {sentTo ? <InlineAlert tone="success">{forgotSentMessage(sentTo)}</InlineAlert> : null}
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
          disabled={formik.isSubmitting}
        />
        <Button type="submit" size="lg" variant={sentTo ? "secondary" : "primary"} className="mt-2 w-full" disabled={formik.isSubmitting}>
          {sentTo ? FORGOT_COPY.sendAgain : FORGOT_COPY.send}
        </Button>
      </form>
      <Link href={loginHref} className={cn("gap-1.5 text-sm leading-5", AUTH_TEXT_LINK)}>
        <ArrowLeft aria-hidden="true" strokeWidth={2} className="size-4" />
        {FORGOT_COPY.back}
      </Link>
    </>
  );
}
