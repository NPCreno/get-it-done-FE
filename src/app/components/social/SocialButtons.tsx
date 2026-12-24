"use client";
import { useEffect, useState } from "react";
import { Loader2 } from "lucide-react";
import { getSocialProviders, startSocial } from "@/app/api/socialRequests";
import { Button } from "@/app/components/ui/button";
import { getActiveApiTransport } from "@/lib/apiTransport";
import { currentNext } from "@/lib/safeNext";
import { SOCIAL_COPY, type SocialProvider } from "@/lib/socialSignIn";
import { AUTH_SMALL } from "@/app/components/auth/AuthLayout";
import { ProviderIcon } from "./ProviderIcon";

/**
 * FEAT-04b: "Continue with Google / Discord" under the login and signup forms. Asks the BE which providers have
 * keys; with none (or no answer) it renders nothing, so the pages look as before until OPS-06 sets the keys.
 * A press asks the BFF to start (it keeps the state in a cookie) and sends the browser to the provider.
 */
export default function SocialButtons({
  rememberMe = false,
  disabled = false,
  preview,
}: {
  /** The login form's Remember me, for a long session. */
  rememberMe?: boolean;
  disabled?: boolean;
  /** `/dev/auth` only: show these providers without asking. */
  preview?: SocialProvider[];
}) {
  const [providers, setProviders] = useState<SocialProvider[]>(preview ?? []);
  const [pending, setPending] = useState<SocialProvider | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (preview || getActiveApiTransport() !== null) return;
    const ctl = new AbortController();
    void getSocialProviders({ signal: ctl.signal }).then((r) => {
      if (r.ok) setProviders(r.data.providers);
    });
    return () => ctl.abort();
  }, [preview]);

  if (providers.length === 0) return null;

  const go = async (provider: SocialProvider) => {
    setPending(provider);
    setError(null);
    // FEAT-07d: a connector consent sent here keeps its way back (the BFF checks it with safeNext).
    const r = await startSocial(provider, "login", rememberMe, currentNext());
    if (r.ok) {
      window.location.assign(r.data.url);
      return; // stay pending while the browser leaves
    }
    setPending(null);
    setError(r.message || SOCIAL_COPY.startFailed);
  };

  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-center gap-3" aria-hidden="true">
        <span className="h-px flex-1 bg-border" />
        <span className={AUTH_SMALL}>{SOCIAL_COPY.or}</span>
        <span className="h-px flex-1 bg-border" />
      </div>
      {providers.map((p) => (
        <Button
          key={p}
          variant="secondary"
          size="lg"
          className="w-full"
          disabled={disabled || pending !== null}
          aria-busy={pending === p || undefined}
          onClick={() => void go(p)}
        >
          {pending === p ? <Loader2 aria-hidden="true" className="animate-spin" /> : <ProviderIcon provider={p} />}
          {SOCIAL_COPY.continueWith(p)}
        </Button>
      ))}
      {error ? (
        <p role="alert" className="text-sm leading-5 text-error">
          {error}
        </p>
      ) : null}
    </div>
  );
}
