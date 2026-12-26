"use client";
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Loader2 } from "lucide-react";
import { finishSocial } from "@/app/api/socialRequests";
import { Button } from "@/app/components/ui/button";
import { AuthTitle } from "@/app/components/auth/AuthLayout";
import WakeHint from "@/app/components/auth/WakeHint";
import {
  isSocialProvider,
  readCallbackParams,
  SOCIAL_COPY,
  socialBackHref,
  socialErrorText,
  type SocialMode,
} from "@/lib/socialSignIn";

type View = { kind: "working" } | { kind: "failed"; message: string; mode: SocialMode | null };

/**
 * FEAT-04b/04d: reads `code` and `state` (or the provider's `error`) once, removes them from the address bar, and
 * posts them to the BFF, which checks the state against this browser's cookie. Success: a fresh load of where
 * the BFF says (the dashboard, or Settings after a connection), a same-origin navigation so the new session
 * cookies are sent. One post only, also under Strict Mode's double effect (a state works once).
 */
export default function SocialCallbackView({ provider }: { provider: string }) {
  const [view, setView] = useState<View>({ kind: "working" });
  const sent = useRef(false);

  useEffect(() => {
    if (sent.current) return;
    sent.current = true;
    const params = readCallbackParams(window);
    if (!isSocialProvider(provider) || params.kind === "incomplete") {
      setView({ kind: "failed", message: SOCIAL_COPY.incomplete, mode: null });
      return;
    }
    if (params.kind === "cancelled") {
      setView({ kind: "failed", message: SOCIAL_COPY.cancelled, mode: null });
      return;
    }
    void finishSocial(provider, params.code, params.state).then((r) => {
      if (r.ok && r.href && r.href.startsWith("/") && !r.href.startsWith("//")) {
        // A deleted account leaves nothing of this session behind (like logOutAndLeave).
        if (r.mode === "delete") localStorage.removeItem("pomodoroTimerState");
        window.location.replace(r.href);
        return;
      }
      setView({ kind: "failed", message: r.message || socialErrorText(r.status, null), mode: r.mode });
    });
  }, [provider]);

  if (view.kind === "working") {
    return (
      <>
        <AuthTitle title={SOCIAL_COPY.signingIn} />
        <Loader2 aria-hidden="true" className="mx-auto size-6 animate-spin text-secondary" />
        <WakeHint pending />
      </>
    );
  }
  return (
    <>
      {view.message === SOCIAL_COPY.cancelled ? (
        <AuthTitle title={SOCIAL_COPY.cancelled} />
      ) : (
        <AuthTitle
          title={
            view.mode === "link"
              ? SOCIAL_COPY.linkFailedTitle
              : view.mode === "delete"
                ? SOCIAL_COPY.deleteFailedTitle
                : SOCIAL_COPY.failedTitle
          }
          subtitle={view.message}
        />
      )}
      <Button asChild size="lg" variant="secondary" className="w-full">
        <Link href={socialBackHref(view.mode)}>{view.mode === "link" || view.mode === "delete" ? SOCIAL_COPY.backToSettings : SOCIAL_COPY.backToLogin}</Link>
      </Button>
    </>
  );
}
