"use client";
import { useEffect, useState } from "react";
import { Loader2 } from "lucide-react";
import { startSocial } from "@/app/api/socialRequests";
import { Button } from "@/app/components/ui/button";
import { ProviderIcon } from "@/app/components/social/ProviderIcon";
import type { ToastController } from "@/hooks/toastController";
import { ApiError } from "@/lib/query/unwrap";
import { useIdentities, useRemoveIdentity } from "@/lib/query/identities";
import {
  CONNECTED_COPY as COPY,
  CONNECTED_SECTION_ID,
  isSocialProvider,
  providerLabel,
  SOCIAL_COPY,
  SOCIAL_PROVIDERS,
  type SocialProvider,
} from "@/lib/socialSignIn";
import { SettingsSection } from "./SettingsSection";

/** Reads `?connected=<provider>` (set by the callback after a connection) once and removes it. */
function useConnectedNotice(toast: ToastController) {
  useEffect(() => {
    const q = new URLSearchParams(window.location.search);
    const p = q.get("connected");
    if (!p) return;
    q.delete("connected");
    const rest = q.toString();
    window.history.replaceState(null, "", `${window.location.pathname}${rest ? `?${rest}` : ""}${window.location.hash}`);
    if (isSocialProvider(p)) toast.success(COPY.connectedToast(p));
  }, [toast]);
}

/**
 * FEAT-04d: Settings → "Connected accounts". One row per provider the BE has keys for (and any still connected
 * after its keys were removed): connected rows show the email the provider gave and a Disconnect button; the
 * others a Connect button that starts the provider's sign-in and comes back here. Hidden when there is nothing
 * to show (no keys, nothing connected, or `/demo`).
 */
export default function ConnectedAccountsSection({ toast }: { toast: ToastController }) {
  const list = useIdentities();
  const remove = useRemoveIdentity();
  const [starting, setStarting] = useState<SocialProvider | null>(null);
  useConnectedNotice(toast);

  const data = list.data;
  const shown = SOCIAL_PROVIDERS.filter(
    (p) => data?.providers.includes(p) || data?.items.some((i) => i.provider === p)
  );
  if (list.isError && !data) {
    return (
      <SettingsSection id={CONNECTED_SECTION_ID} title={COPY.title} description={COPY.description}>
        <p className="text-sm leading-5 text-secondary">{COPY.loadFailed}</p>
      </SettingsSection>
    );
  }
  if (!data || shown.length === 0) return null;

  const connect = async (p: SocialProvider) => {
    setStarting(p);
    const r = await startSocial(p, "link");
    if (r.ok) {
      window.location.assign(r.data.url);
      return;
    }
    setStarting(null);
    toast.error(r.message || SOCIAL_COPY.startFailed);
  };

  const disconnect = (p: SocialProvider) =>
    remove.mutate(p, {
      onSuccess: () => toast.success(COPY.disconnectedToast(p)),
      onError: (e) => toast.error(e instanceof ApiError ? e.failure.message : SOCIAL_COPY.startFailed),
    });

  return (
    <SettingsSection id={CONNECTED_SECTION_ID} title={COPY.title} description={COPY.description}>
      <ul className="flex flex-col gap-3">
        {shown.map((p) => {
          const item = data.items.find((i) => i.provider === p);
          const busy = starting === p || (remove.isPending && remove.variables === p);
          return (
            <li key={p} className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex min-w-0 items-center gap-3 [&_svg]:size-5 [&_svg]:shrink-0">
                <ProviderIcon provider={p} />
                <div className="flex min-w-0 flex-col">
                  <span className="font-bold">{providerLabel(p)}</span>
                  <span className="truncate text-sm leading-5 text-secondary">
                    {item ? COPY.connectedOn(item.email, item.connectedAt) : COPY.notConnected}
                  </span>
                </div>
              </div>
              {item ? (
                <Button variant="secondary" disabled={busy || starting !== null} aria-busy={busy || undefined} onClick={() => disconnect(p)}>
                  {busy ? <Loader2 aria-hidden="true" className="animate-spin" /> : null}
                  {COPY.disconnect}
                </Button>
              ) : data.providers.includes(p) ? (
                <Button variant="secondary" disabled={busy || starting !== null} aria-busy={busy || undefined} onClick={() => void connect(p)}>
                  {busy ? <Loader2 aria-hidden="true" className="animate-spin" /> : null}
                  {COPY.connect}
                </Button>
              ) : null}
            </li>
          );
        })}
      </ul>
      {!data.hasPassword && data.items.length === 1 ? (
        <p className="text-sm leading-5 text-secondary">{COPY.noPassword}</p>
      ) : null}
    </SettingsSection>
  );
}
