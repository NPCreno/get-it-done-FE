"use client";
import React, { useState } from "react";
import Link from "next/link";
import { useFormik } from "formik";
import { Loader2 } from "lucide-react";
import { loginSchema } from "@/app/schemas/loginSchema";
import { Button } from "@/app/components/ui/button";
import { TextField } from "@/app/components/ui/field";
import { InlineAlert } from "@/app/components/ui/display";
import { Checkbox } from "@/app/components/ui/controls";
import { currentNext, safeNext } from "@/lib/safeNext";
import { cn } from "@/lib/utils";
import { PASSWORD_RESET_ENABLED } from "@/lib/passwordReset";
import WakeHint from "./WakeHint";
import SocialButtons from "@/app/components/social/SocialButtonsLazy";
import { PasswordField } from "./PasswordField";
import { AUTH_INLINE_LINK, AUTH_TEXT_LINK, AuthAltLine, AuthTitle } from "./AuthLayout";
import { parseRetryAfter } from "@/lib/retryAfter";
import { LOGIN_COPY, loginAlertFor, loginRequestBody, wrongCredentialsParts, type LoginAlert } from "./authCopy";
import { useFocusFirstInvalid, useFocusOnFailure, useNextAwareHref, useResetNotice } from "./authHooks";

interface LoginFormValues {
  usernameOrEmail: string;
  password: string;
  rememberMe: boolean;
}

const RESET_PATH = "/forgot-password";

function AlertText({ alert, resetEnabled }: { alert: LoginAlert; resetEnabled: boolean }) {
  if (alert.kind === "text") return <>{alert.text}</>;
  const parts = wrongCredentialsParts(resetEnabled);
  return (
    <>
      {parts.before}
      {parts.link ? (
        <Link href={RESET_PATH} className={AUTH_INLINE_LINK}>
          {parts.link}
        </Link>
      ) : null}
      {parts.after}
    </>
  );
}

/**
 * R2 log in (board 06). Posts to the BFF `/api/auth/login`, which sets the cookies (and the RD-3 appearance
 * cookie). A 401 shows the board's wrong-credentials sentence; BUG-08's lockout uses the same alert.
 * The field is labelled "Email" as drawn but still takes a username (today's rule).
 */
export default function LoginForm({
  resetEnabled = PASSWORD_RESET_ENABLED,
  preview,
}: {
  resetEnabled?: boolean;
  /** `/dev/auth` only: start in a drawn state (`notice`: FEAT-12's success alert after a reset). */
  preview?: { values?: LoginFormValues; alert?: LoginAlert; notice?: string };
}) {
  // FEAT-12: "Password changed. …" after `/forgot-password` (`?reset=1&left=N`). An error alert replaces it.
  const resetNotice = useResetNotice();
  const notice = preview?.notice ?? resetNotice;
  const [pending, setPending] = useState(false);
  const [alert, setAlert] = useState<LoginAlert | null>(preview?.alert ?? null);
  const [failures, setFailures] = useState(0);
  const alertRef = useFocusOnFailure(failures);
  const signupHref = useNextAwareHref("/signup");

  const formik = useFormik<LoginFormValues>({
    initialValues: preview?.values ?? { usernameOrEmail: "", password: "", rememberMe: false },
    validationSchema: loginSchema,
    onSubmit: async (values) => {
      setPending(true);
      setAlert(null);
      let ok = false;
      try {
        const response = await fetch("/api/auth/login", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(loginRequestBody(values)),
        });
        const result = (await response.json().catch(() => ({}))) as { success?: boolean; message?: unknown };
        if (response.ok && result.success) {
          ok = true;
          // A hard navigation so all data is fresh. Back to the OAuth consent page when a validated `next`
          // points there (FEAT-07d), otherwise the dashboard.
          window.location.href = safeNext(currentNext());
          return;
        }
        setAlert(loginAlertFor(response.status, result.message, parseRetryAfter(response.headers.get("retry-after"))));
      } catch {
        setAlert(loginAlertFor(0, null));
      } finally {
        // Stay disabled while the browser leaves for the dashboard.
        if (!ok) {
          setPending(false);
          setFailures((n) => n + 1);
        }
      }
    },
  });
  const formRef = useFocusFirstInvalid(formik.submitCount, formik.isSubmitting, formik.isValid);

  const errorOf = (name: keyof LoginFormValues) => (formik.touched[name] ? formik.errors[name] : undefined);

  return (
    <>
      <AuthTitle title={LOGIN_COPY.title} subtitle={LOGIN_COPY.subtitle} />
      {alert ? (
        <InlineAlert ref={alertRef} tabIndex={-1} tone="error">
          <AlertText alert={alert} resetEnabled={resetEnabled} />
        </InlineAlert>
      ) : notice ? (
        <InlineAlert tone="success">{notice}</InlineAlert>
      ) : null}
      <form ref={formRef} noValidate className="flex flex-col gap-4" onSubmit={formik.handleSubmit}>
        <TextField
          label={LOGIN_COPY.email}
          name="usernameOrEmail"
          type="text"
          inputMode="email"
          autoComplete="email"
          autoCapitalize="none"
          spellCheck={false}
          value={formik.values.usernameOrEmail}
          onChange={formik.handleChange}
          onBlur={formik.handleBlur}
          error={errorOf("usernameOrEmail")}
          disabled={pending}
        />
        <PasswordField
          label={LOGIN_COPY.password}
          labelAside={
            resetEnabled ? (
              <Link href={RESET_PATH} className={cn("text-sm leading-5", AUTH_TEXT_LINK)}>
                {LOGIN_COPY.forgot}
              </Link>
            ) : null
          }
          name="password"
          autoComplete="current-password"
          value={formik.values.password}
          onChange={formik.handleChange}
          onBlur={formik.handleBlur}
          hint={errorOf("password") ? { tone: "error", text: errorOf("password")! } : null}
          disabled={pending}
        />
        {/* Not on board 06: kept at the user's request (addendum); 16 px above and below (the form gap). */}
        <Checkbox
          label={LOGIN_COPY.rememberMe}
          name="rememberMe"
          checked={formik.values.rememberMe}
          onChange={formik.handleChange}
          disabled={pending}
        />
        <Button type="submit" size="lg" className="w-full" disabled={pending} aria-busy={pending || undefined}>
          {pending ? <Loader2 aria-hidden="true" className="animate-spin" /> : null}
          {LOGIN_COPY.submit}
        </Button>
        {/* UX-03: a cold start can take up to a minute; say so after 5 s. */}
        <WakeHint pending={pending} />
      </form>
      {/* FEAT-04b: Google / Discord, only when the BE has their keys; Remember me carries over. */}
      <SocialButtons rememberMe={formik.values.rememberMe} disabled={pending} />
      <AuthAltLine alt={{ lead: LOGIN_COPY.altLead, label: LOGIN_COPY.altLink, href: signupHref }} />
    </>
  );
}
