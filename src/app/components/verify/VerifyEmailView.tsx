"use client";
import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Loader2 } from "lucide-react";
import { confirmEmailVerification } from "@/app/api/userRequests";
import { consumeResetToken } from "@/lib/emailReset";
import { VERIFY_HOME_HREF, VERIFY_PAGE_COPY, verifyStateOf, type VerifyPageState } from "@/lib/emailVerify";
import { Button } from "@/app/components/ui/button";
import { AuthTitle } from "@/app/components/auth/AuthLayout";
import WakeHint from "@/app/components/auth/WakeHint";

function HomeButton({ label = VERIFY_PAGE_COPY.home, variant = "primary" as const }: { label?: string; variant?: "primary" | "secondary" }) {
  return (
    <Button asChild size="lg" variant={variant} className="w-full">
      <Link href={VERIFY_HOME_HREF}>{label}</Link>
    </Button>
  );
}

/**
 * FEAT-13: `/verify-email#token=…`. On mount it reads the token from the fragment once and removes it from the
 * address bar (same rule as `/reset-password`), then posts it to the BFF `/api/auth/verify-email` straight away:
 * no button, the click in the email was the intent. The token lives only in this component's state.
 */
export default function VerifyEmailView({ preview }: { preview?: VerifyPageState }) {
  const [token, setToken] = useState<string | null | undefined>(undefined);
  const [state, setState] = useState<VerifyPageState>(preview ?? { kind: "checking" });
  const [attempt, setAttempt] = useState(0);
  const read = useRef(false);

  useEffect(() => {
    if (preview || read.current) return;
    read.current = true;
    const t = consumeResetToken(window);
    setToken(t);
    if (t === null) setState({ kind: "noToken" });
  }, [preview]);

  // One request per attempt, also under Strict Mode's double effect (a second post of a used token would read
  // as "already confirmed").
  const sentFor = useRef(-1);
  useEffect(() => {
    if (preview || !token || sentFor.current === attempt) return;
    sentFor.current = attempt;
    setState({ kind: "checking" });
    void confirmEmailVerification({ token }).then((result) => {
      setState(result.ok ? verifyStateOf(result) : verifyStateOf({ ok: false, status: result.status, message: result.message }));
    });
  }, [token, attempt, preview]);

  switch (state.kind) {
    case "checking":
      return (
        <>
          <AuthTitle title={VERIFY_PAGE_COPY.checking} />
          <Loader2 aria-hidden="true" className="mx-auto size-6 animate-spin text-secondary" />
          <WakeHint pending />
        </>
      );
    case "noToken":
      return (
        <>
          <AuthTitle title={VERIFY_PAGE_COPY.noTokenTitle} subtitle={VERIFY_PAGE_COPY.noTokenText} />
          <HomeButton label={VERIFY_PAGE_COPY.newLink} variant="secondary" />
        </>
      );
    case "confirmed":
      return (
        <>
          <AuthTitle title={VERIFY_PAGE_COPY.confirmedTitle} subtitle={VERIFY_PAGE_COPY.confirmedText} />
          <HomeButton />
        </>
      );
    case "already":
      return (
        <>
          <AuthTitle title={VERIFY_PAGE_COPY.alreadyTitle} subtitle={VERIFY_PAGE_COPY.alreadyText} />
          <HomeButton />
        </>
      );
    case "failed":
      return (
        <>
          <AuthTitle title={VERIFY_PAGE_COPY.failedTitle} subtitle={state.message} />
          <HomeButton label={VERIFY_PAGE_COPY.newLink} variant="secondary" />
        </>
      );
    case "error":
      return (
        <>
          <AuthTitle title={VERIFY_PAGE_COPY.failedTitle} subtitle={state.message} />
          <Button type="button" size="lg" className="w-full" onClick={() => setAttempt((n) => n + 1)}>
            {VERIFY_PAGE_COPY.retry}
          </Button>
        </>
      );
  }
}
