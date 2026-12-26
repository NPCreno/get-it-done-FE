"use client";
import React, { useState } from "react";
import { useFormik, type FormikTouched } from "formik";
import { Loader2 } from "lucide-react";
import { signUpSchema } from "@/app/schemas/signUpSchema";
import { createUser } from "@/app/api/userRequests";
import { toSignupRequest } from "@/app/contracts/mappers";
import { browserStore, storedTags } from "@/lib/signupRef";
import { isUserFacing } from "@/lib/apiClient";
import { LEGAL_LINKS } from "@/lib/passwordReset";
import { Button } from "@/app/components/ui/button";
import { TextField } from "@/app/components/ui/field";
import { InlineAlert } from "@/app/components/ui/display";
import WakeHint from "./WakeHint";
import { PasswordField } from "./PasswordField";
import { AUTH_INLINE_LINK, AUTH_SMALL, AuthAltLine, AuthTitle } from "./AuthLayout";
import SocialButtons from "@/app/components/social/SocialButtonsLazy";
import { SIGNED_UP_COPY, SIGNUP_COPY, passwordHint, showTermsLine } from "./authCopy";
import { useFocusFirstInvalid, useFocusOnFailure, useNextAwareHref } from "./authHooks";

export interface SignupFormValues {
  fullname: string;
  username: string;
  email: string;
  password: string;
}

const EMPTY: SignupFormValues = { fullname: "", username: "", email: "", password: "" };

/**
 * R2 sign up (board 06). Creates the account through the BFF `/api/auth/signup` (BUG-07's duplicate message
 * comes back as a user-facing failure), then logs in through `/api/auth/login`. Today's username field stays,
 * after "Your name" (a listed deviation). The terms line shows only with real Terms and Privacy links.
 */
export default function SignupForm({
  onSignedUp,
  preview,
}: {
  onSignedUp: () => void;
  /** `/dev/auth` only: start in a drawn state. */
  preview?: { values: SignupFormValues; touched?: FormikTouched<SignupFormValues> };
}) {
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const [failures, setFailures] = useState(0);
  const alertRef = useFocusOnFailure(failures);
  const loginHref = useNextAwareHref("/login");

  const fail = (message: string) => {
    setError(message);
    setFailures((n) => n + 1);
  };

  const formik = useFormik<SignupFormValues>({
    initialValues: preview?.values ?? EMPTY,
    initialTouched: preview?.touched,
    // The preview shows its drawn error at once.
    validateOnMount: Boolean(preview),
    validationSchema: signUpSchema,
    onSubmit: async (values) => {
      setPending(true);
      setError("");
      let ok = false;
      try {
        const signup = await createUser(toSignupRequest(values, storedTags(browserStore())));
        if (!signup.ok) {
          if (isUserFacing(signup)) fail(signup.message);
          return;
        }
        // The route handler sets the auth cookies server-side.
        const login = await fetch("/api/auth/login", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ usernameOrEmail: values.email, password: values.password, rememberMe: true }),
        });
        const result = (await login.json().catch(() => ({}))) as { success?: boolean };
        if (login.ok && result.success) {
          ok = true;
          onSignedUp();
        } else {
          fail(SIGNED_UP_COPY.loginFailed);
        }
      } catch (e) {
        fail(e instanceof Error && e.message ? e.message : "An error occurred during signup. Please try again.");
      } finally {
        if (!ok) setPending(false);
      }
    },
  });
  const formRef = useFocusFirstInvalid(formik.submitCount, formik.isSubmitting, formik.isValid);

  const errorOf = (name: keyof SignupFormValues) => (formik.touched[name] ? formik.errors[name] : undefined);
  const pwHint = passwordHint(formik.values.password, Boolean(formik.touched.password) || formik.submitCount > 0);

  return (
    <>
      <AuthTitle title={SIGNUP_COPY.title} subtitle={SIGNUP_COPY.subtitle} />
      {error ? (
        <InlineAlert ref={alertRef} tabIndex={-1} tone="error">
          {error}
        </InlineAlert>
      ) : null}
      <form ref={formRef} noValidate className="flex flex-col gap-4" onSubmit={formik.handleSubmit}>
        <TextField
          label={SIGNUP_COPY.name}
          name="fullname"
          autoComplete="name"
          value={formik.values.fullname}
          onChange={formik.handleChange}
          onBlur={formik.handleBlur}
          error={errorOf("fullname")}
          disabled={pending}
        />
        <TextField
          label={SIGNUP_COPY.username}
          name="username"
          autoComplete="username"
          autoCapitalize="none"
          spellCheck={false}
          value={formik.values.username}
          onChange={formik.handleChange}
          onBlur={formik.handleBlur}
          error={errorOf("username")}
          disabled={pending}
        />
        <TextField
          label={SIGNUP_COPY.email}
          name="email"
          type="email"
          autoComplete="email"
          value={formik.values.email}
          onChange={formik.handleChange}
          onBlur={formik.handleBlur}
          error={errorOf("email")}
          disabled={pending}
        />
        <PasswordField
          label={SIGNUP_COPY.password}
          name="password"
          autoComplete="new-password"
          value={formik.values.password}
          onChange={formik.handleChange}
          onBlur={formik.handleBlur}
          hint={pwHint}
          disabled={pending}
        />
        <Button type="submit" size="lg" className="mt-2 w-full" disabled={pending} aria-busy={pending || undefined}>
          {pending ? <Loader2 aria-hidden="true" className="animate-spin" /> : null}
          {SIGNUP_COPY.submit}
        </Button>
        {/* UX-03: a cold start can take up to a minute; say so after 5 s. */}
        <WakeHint pending={pending} />
        {showTermsLine(LEGAL_LINKS) && LEGAL_LINKS ? (
          <p className={AUTH_SMALL}>
            {SIGNUP_COPY.terms[0]}
            <a href={LEGAL_LINKS.terms} className={AUTH_INLINE_LINK}>
              {SIGNUP_COPY.terms[1]}
            </a>
            {SIGNUP_COPY.terms[2]}
            <a href={LEGAL_LINKS.privacy} className={AUTH_INLINE_LINK}>
              {SIGNUP_COPY.terms[3]}
            </a>
            {SIGNUP_COPY.terms[4]}
          </p>
        ) : null}
      </form>
      {/* FEAT-04b: sign up with Google / Discord, only when the BE has their keys. */}
      <SocialButtons disabled={pending} />
      <AuthAltLine alt={{ lead: SIGNUP_COPY.altLead, label: SIGNUP_COPY.altLink, href: loginHref }} />
    </>
  );
}
