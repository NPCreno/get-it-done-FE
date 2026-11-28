"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import AuthLayout, { AuthTitle } from "@/app/components/auth/AuthLayout";
import SignupForm from "@/app/components/auth/SignupForm";
import { SIGNED_UP_COPY, SIGNUP_COPY } from "@/app/components/auth/authCopy";
import { useNextAwareHref } from "@/app/components/auth/authHooks";
import { currentNext, DEFAULT_AFTER_LOGIN, safeNext } from "@/lib/safeNext";
import { serverWake } from "@/lib/serverWake";

/** R2: board 06 "Sign up". The success state is not drawn; it keeps today's words, in the board's frame. */
export default function SignupPage() {
  const router = useRouter();
  const loginHref = useNextAwareHref("/login");
  const [signedUp, setSignedUp] = useState(false);
  const [resumingConsent, setResumingConsent] = useState(false);

  // UX-03: start waking a sleeping backend while the visitor types (one ping per 10 minutes).
  useEffect(() => {
    serverWake.warmUp();
  }, []);

  const onSignedUp = () => {
    setSignedUp(true);
    // After the success message, go to the dashboard, or back to the OAuth consent page when a validated
    // `next` points there (FEAT-07d).
    const next = safeNext(currentNext());
    setResumingConsent(next !== DEFAULT_AFTER_LOGIN);
    setTimeout(() => router.push(next), 3000);
  };

  return (
    <AuthLayout alt={signedUp ? undefined : { lead: SIGNUP_COPY.altLead, label: SIGNUP_COPY.altLink, href: loginHref }}>
      {signedUp ? (
        <div role="status">
          <AuthTitle
            title={SIGNED_UP_COPY.title}
            subtitle={resumingConsent ? SIGNED_UP_COPY.toConsent : SIGNED_UP_COPY.toDashboard}
          />
        </div>
      ) : (
        <SignupForm onSignedUp={onSignedUp} />
      )}
    </AuthLayout>
  );
}
