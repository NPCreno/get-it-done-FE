"use client";
import { useEffect } from "react";
import AuthLayout from "@/app/components/auth/AuthLayout";
import LoginForm from "@/app/components/auth/LoginForm";
import { LOGIN_COPY } from "@/app/components/auth/authCopy";
import { useNextAwareHref } from "@/app/components/auth/authHooks";
import { resumeConsentIfSignedIn } from "@/lib/resumeConsent";
import { serverWake } from "@/lib/serverWake";

/** R2: board 06 "Log in". */
export default function LoginPage() {
  const signupHref = useNextAwareHref("/signup");

  // A signed-in user sent here by a cross-site OAuth navigation goes straight back to consent.
  useEffect(() => {
    void resumeConsentIfSignedIn();
  }, []);

  // UX-03: start waking a sleeping backend while the visitor types (one ping per 10 minutes).
  useEffect(() => {
    serverWake.warmUp();
  }, []);

  return (
    <AuthLayout alt={{ lead: LOGIN_COPY.altLead, label: LOGIN_COPY.altLink, href: signupHref }}>
      <LoginForm />
    </AuthLayout>
  );
}
