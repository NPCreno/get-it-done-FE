"use client";
import React, { useState } from "react";
import Link from "next/link";
import { useFormik, type FormikTouched } from "formik";
import { ArrowLeft, Loader2 } from "lucide-react";
import { recoverPassword } from "@/app/api/userRequests";
import { isUserFacing } from "@/lib/apiClient";
import {
  RECOVERY_COPY,
  recoverRequestBody,
  recoverySuccessHref,
  validateRecoveryForm,
  type RecoveryFormValues,
} from "@/lib/recoveryCodes";
import { NEW_LINK_HREF } from "@/lib/emailReset";
import { cn } from "@/lib/utils";
import { Button } from "@/app/components/ui/button";
import { TextField } from "@/app/components/ui/field";
import { InlineAlert } from "@/app/components/ui/display";
import WakeHint from "./WakeHint";
import { PasswordField } from "./PasswordField";
import { AUTH_INLINE_LINK, AUTH_SMALL, AUTH_TEXT_LINK, AuthTitle } from "./AuthLayout";
import { passwordHint, signupPasswordError } from "./authCopy";
import { useFocusFirstInvalid, useFocusOnFailure, useNextAwareHref } from "./authHooks";

const EMPTY: RecoveryFormValues = { identifier: "", code: "", newPassword: "", confirmPassword: "" };

/**
 * FEAT-12 (plan 68b §2): `/forgot-password` with a recovery code, in board 06's auth layout. Username or email,
 * a recovery code (spaces, lowercase and missing dashes are fine), a new password with signup's rule and hint,
 * and the confirmation. Posts to the BFF `/api/auth/recover`; the BE's 400 and 429 sentences show in the alert,
 * which takes focus. Success goes to `/login?reset=1&left=N`. Nothing typed here is stored or logged.
 * FEAT-02: inside `/forgot-password`'s tabs `onUseEmail` is given, and the small print reads "No recovery codes?
 * Email me a link instead.", with "Email me a link" a link to `/forgot-password?method=email` (a plain click
 * switches the tab in place through `onUseEmail`; a modified click opens the link as usual).
 */
export default function RecoveryResetView({
  preview,
  onUseEmail,
}: {
  /** FEAT-02: switches to "Email me a link"; only when that tab exists. */
  onUseEmail?: () => void;
  /** `/dev/auth` only: start in a drawn state, and never send. */
  preview?: { values: RecoveryFormValues; touched?: FormikTouched<RecoveryFormValues>; error?: string };
}) {
  const [pending, setPending] = useState(false);
  const [error, setError] = useState(preview?.error ?? "");
  const [failures, setFailures] = useState(0);
  const alertRef = useFocusOnFailure(failures);
  const loginHref = useNextAwareHref("/login");

  const fail = (message: string) => {
    setError(message);
    setFailures((n) => n + 1);
  };

  const formik = useFormik<RecoveryFormValues>({
    initialValues: preview?.values ?? EMPTY,
    initialTouched: preview?.touched,
    validateOnMount: Boolean(preview),
    validate: (values) => validateRecoveryForm(values, signupPasswordError),
    onSubmit: async (values) => {
      if (preview) return;
      setPending(true);
      setError("");
      let ok = false;
      try {
        const result = await recoverPassword(recoverRequestBody(values));
        if (result.ok) {
          ok = true;
          // A hard navigation: every session of this account just ended.
          window.location.href = recoverySuccessHref(result.data.remaining);
          return;
        }
        if (isUserFacing(result)) fail(result.message);
      } finally {
        if (!ok) setPending(false);
      }
    },
  });
  const formRef = useFocusFirstInvalid(formik.submitCount, formik.isSubmitting, formik.isValid);

  const errorOf = (name: keyof RecoveryFormValues) => (formik.touched[name] ? formik.errors[name] : undefined);
  const showPwErrors = Boolean(formik.touched.newPassword) || formik.submitCount > 0;
  const pwHint = passwordHint(formik.values.newPassword, showPwErrors);
  const confirmError = errorOf("confirmPassword");

  return (
    <>
      <AuthTitle title={RECOVERY_COPY.title} subtitle={RECOVERY_COPY.subtitle} />
      {error ? (
        <InlineAlert ref={alertRef} tabIndex={-1} tone="error">
          {error}
        </InlineAlert>
      ) : null}
      <form ref={formRef} noValidate className="flex flex-col gap-4" onSubmit={formik.handleSubmit}>
        <TextField
          label={RECOVERY_COPY.identifier}
          name="identifier"
          type="text"
          inputMode="email"
          autoComplete="username"
          autoCapitalize="none"
          spellCheck={false}
          value={formik.values.identifier}
          onChange={formik.handleChange}
          onBlur={formik.handleBlur}
          error={errorOf("identifier")}
          disabled={pending}
        />
        <TextField
          label={RECOVERY_COPY.code}
          name="code"
          type="text"
          autoComplete="one-time-code"
          autoCapitalize="characters"
          autoCorrect="off"
          spellCheck={false}
          maxLength={32}
          className="[&_input]:font-mono [&_input]:tracking-[.04em]"
          value={formik.values.code}
          onChange={formik.handleChange}
          onBlur={formik.handleBlur}
          hint={RECOVERY_COPY.codeHint}
          error={errorOf("code")}
          disabled={pending}
        />
        <PasswordField
          label={RECOVERY_COPY.password}
          name="newPassword"
          autoComplete="new-password"
          value={formik.values.newPassword}
          onChange={formik.handleChange}
          onBlur={formik.handleBlur}
          hint={pwHint}
          disabled={pending}
        />
        <PasswordField
          label={RECOVERY_COPY.confirm}
          name="confirmPassword"
          autoComplete="new-password"
          value={formik.values.confirmPassword}
          onChange={formik.handleChange}
          onBlur={formik.handleBlur}
          hint={confirmError ? { tone: "error", text: confirmError } : null}
          disabled={pending}
        />
        <Button type="submit" size="lg" className="mt-2 w-full" disabled={pending} aria-busy={pending || undefined}>
          {pending ? <Loader2 aria-hidden="true" className="animate-spin" /> : null}
          {RECOVERY_COPY.submit}
        </Button>
        {/* UX-03: a cold start can take up to a minute; say so after 5 s. */}
        <WakeHint pending={pending} />
        {onUseEmail ? (
          <p className={AUTH_SMALL}>
            {RECOVERY_COPY.smallPrintEmailLead}{" "}
            <Link
              href={NEW_LINK_HREF}
              className={AUTH_INLINE_LINK}
              onClick={(e) => {
                if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
                e.preventDefault();
                onUseEmail();
              }}
            >
              {RECOVERY_COPY.smallPrintEmailAction}
            </Link>{" "}
            {RECOVERY_COPY.smallPrintEmailTail}
          </p>
        ) : (
          <p className={AUTH_SMALL}>{RECOVERY_COPY.smallPrint}</p>
        )}
      </form>
      <Link href={loginHref} className={cn("gap-1.5 text-sm leading-5", AUTH_TEXT_LINK)}>
        <ArrowLeft aria-hidden="true" strokeWidth={2} className="size-4" />
        {RECOVERY_COPY.back}
      </Link>
    </>
  );
}
