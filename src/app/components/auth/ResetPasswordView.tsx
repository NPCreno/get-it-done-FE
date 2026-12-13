"use client";
import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useFormik, type FormikTouched } from "formik";
import { ArrowLeft, Loader2 } from "lucide-react";
import { confirmPasswordReset } from "@/app/api/userRequests";
import { isUserFacing } from "@/lib/apiClient";
import {
  EMAIL_RESET_SUCCESS_HREF,
  NEW_LINK_HREF,
  RESET_PAGE_COPY,
  confirmFailureOf,
  consumeResetToken,
  validateNewPasswordForm,
  type NewPasswordValues,
} from "@/lib/emailReset";
import { cn } from "@/lib/utils";
import { Button } from "@/app/components/ui/button";
import { InlineAlert } from "@/app/components/ui/display";
import WakeHint from "./WakeHint";
import { PasswordField } from "./PasswordField";
import { AUTH_TEXT_LINK, AuthTitle } from "./AuthLayout";
import { passwordHint, signupPasswordError } from "./authCopy";
import { useFocusFirstInvalid, useFocusOnFailure } from "./authHooks";

const EMPTY: NewPasswordValues = { newPassword: "", confirmPassword: "" };

/** "Ask for a new link": a secondary button to `/forgot-password?method=email`. */
function NewLinkButton() {
  return (
    <Button asChild size="lg" variant="secondary" className="w-full">
      <Link href={NEW_LINK_HREF}>{RESET_PAGE_COPY.newLink}</Link>
    </Button>
  );
}

export interface ResetPreview {
  /** null = the no-token state. */
  token: string | null;
  values?: NewPasswordValues;
  touched?: FormikTouched<NewPasswordValues>;
  error?: { message: string; newLink: boolean };
}

/**
 * FEAT-02 (plan 69b §3): `/reset-password#token=…`. On mount it reads `token` from `location.hash` once and
 * removes the fragment with `history.replaceState`, so the token stays neither in the address bar nor in
 * history. The token lives only in this component's state: never storage, logs or analytics. No token (or a
 * malformed one) shows "This link isn't complete". The form takes a new password with signup's rule and hint and
 * its confirmation, posts to the BFF `/api/auth/password-reset/confirm`, and on success goes to
 * `/login?reset=1`. A 400 shows the BE's sentence and "Ask for a new link"; a 429 shows the BE's wait message.
 */
export default function ResetPasswordView({ preview }: { preview?: ResetPreview }) {
  // undefined until the fragment has been read (the server render knows nothing about it).
  const [token, setToken] = useState<string | null | undefined>(preview ? preview.token : undefined);
  const read = useRef(false);
  useEffect(() => {
    if (preview || read.current) return;
    read.current = true;
    setToken(consumeResetToken(window));
  }, [preview]);

  const [pending, setPending] = useState(false);
  const [error, setError] = useState<{ message: string; newLink: boolean } | null>(preview?.error ?? null);
  const [failures, setFailures] = useState(0);
  const alertRef = useFocusOnFailure(failures);

  const formik = useFormik<NewPasswordValues>({
    initialValues: preview?.values ?? EMPTY,
    initialTouched: preview?.touched,
    validateOnMount: Boolean(preview?.values),
    validate: (values) => validateNewPasswordForm(values, signupPasswordError),
    onSubmit: async (values) => {
      if (preview || !token) return;
      setPending(true);
      setError(null);
      let ok = false;
      try {
        const result = await confirmPasswordReset({ token, newPassword: values.newPassword });
        if (result.ok) {
          ok = true;
          // A hard navigation: every session of this account just ended.
          window.location.href = EMAIL_RESET_SUCCESS_HREF;
          return;
        }
        if (isUserFacing(result)) {
          setError(confirmFailureOf(result));
          setFailures((n) => n + 1);
        }
      } finally {
        if (!ok) setPending(false);
      }
    },
  });
  const formRef = useFocusFirstInvalid(formik.submitCount, formik.isSubmitting, formik.isValid);

  if (token === undefined) return null;

  if (token === null) {
    return (
      <>
        <AuthTitle title={RESET_PAGE_COPY.noTokenTitle} subtitle={RESET_PAGE_COPY.noTokenText} />
        <NewLinkButton />
      </>
    );
  }

  const showPwErrors = Boolean(formik.touched.newPassword) || formik.submitCount > 0;
  const pwHint = passwordHint(formik.values.newPassword, showPwErrors);
  const confirmError = formik.touched.confirmPassword ? formik.errors.confirmPassword : undefined;

  return (
    <>
      <AuthTitle title={RESET_PAGE_COPY.title} />
      {error ? (
        <InlineAlert ref={alertRef} tabIndex={-1} tone="error">
          {error.message}
        </InlineAlert>
      ) : null}
      {error?.newLink ? <NewLinkButton /> : null}
      <form ref={formRef} noValidate className="flex flex-col gap-4" onSubmit={formik.handleSubmit}>
        <PasswordField
          label={RESET_PAGE_COPY.password}
          name="newPassword"
          autoComplete="new-password"
          value={formik.values.newPassword}
          onChange={formik.handleChange}
          onBlur={formik.handleBlur}
          hint={pwHint}
          disabled={pending}
        />
        <PasswordField
          label={RESET_PAGE_COPY.confirm}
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
          {RESET_PAGE_COPY.submit}
        </Button>
        {/* UX-03: a cold start can take up to a minute; say so after 5 s. */}
        <WakeHint pending={pending} />
      </form>
      <Link href="/login" className={cn("gap-1.5 text-sm leading-5", AUTH_TEXT_LINK)}>
        <ArrowLeft aria-hidden="true" strokeWidth={2} className="size-4" />
        {RESET_PAGE_COPY.back}
      </Link>
    </>
  );
}
