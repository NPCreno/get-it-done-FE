"use client";
import { useState, type RefObject } from "react";
import { Button } from "@/app/components/ui/button";
import LoadError from "@/app/components/LoadError";
import type { OAuthGrant } from "@/app/contracts/responses";
import type { ToastController } from "@/hooks/toastController";
import { focusFallback } from "@/lib/focusFallback";
import { isEmptyList } from "@/lib/query/emptiness";
import { loadStateOf } from "@/lib/query/loadState";
import { useOAuthGrants, useRevokeOAuthGrant } from "@/lib/query/oauth";
import { settled } from "@/lib/query/unwrap";
import DisconnectAppDialog from "./DisconnectAppDialog";
import { NO_CONNECTED_APPS_COPY, tokenDate } from "./tokenCopy";

interface ConnectedAppsListProps {
  toast: ToastController;
  /** R4: the Settings section's heading, where focus lands when a row goes. */
  headingRef: RefObject<HTMLHeadingElement | null>;
}

/**
 * FEAT-07d "Connected apps": apps the user approved on the consent page (claude.ai and other MCP
 * clients). Disconnect revokes the grant and every token issued under it.
 */
export default function ConnectedAppsList({ toast, headingRef }: ConnectedAppsListProps) {
  const query = useOAuthGrants();
  const state = loadStateOf(query, isEmptyList);
  const revoke = useRevokeOAuthGrant();
  const [disconnecting, setDisconnecting] = useState<OAuthGrant | null>(null);
  const muted = "text-secondary";
  const border = "border-border";

  const confirmDisconnect = async (grant: OAuthGrant) => {
    setDisconnecting(null);
    // The row goes at once (optimistic), so focus needs somewhere to land.
    focusFallback(headingRef);
    const result = await settled(revoke.mutateAsync(grant.id));
    if (result.ok) toast.success("App disconnected", "It stops working until you connect it again");
    else toast.failure(result.failure);
  };

  return (
    <div className="flex flex-col gap-2">

      {state.status === "loading" ? (
        <p role="status" className={`text-sm ${muted}`}>
          Loading your connected apps…
        </p>
      ) : state.status === "error" ? (
        <LoadError
          widget="your connected apps"
          failure={state.failure}
          onRetry={() => void query.refetch()}
          retrying={query.isFetching}
        />
      ) : state.status === "empty" ? (
        <p className={`text-sm ${muted}`}>{NO_CONNECTED_APPS_COPY}</p>
      ) : (
        <>
          {state.refreshFailure && (
            <LoadError
              widget="your connected apps"
              failure={state.refreshFailure}
              onRetry={() => void query.refetch()}
              retrying={query.isFetching}
              variant="compact"
            />
          )}
          <ul className="flex flex-col text-sm">
            {state.data.map((g) => (
              <li key={g.id} className={`flex flex-wrap items-center justify-between gap-3 border-b py-2 last:border-b-0 ${border}`}>
                <div className="min-w-0">
                  <p className="truncate font-bold" title={g.client_name}>
                    {g.client_name}
                  </p>
                  <p className={`text-xs ${muted}`}>
                    Returns to <span className="break-all">{g.redirect_host}</span> · Connected {tokenDate(g.created_at)} ·
                    Last used {tokenDate(g.last_used_at)}
                  </p>
                </div>
                <Button variant="secondary" size="sm" onClick={() => setDisconnecting(g)} aria-label={`Disconnect ${g.client_name}`}>
                  Disconnect
                </Button>
              </li>
            ))}
          </ul>
        </>
      )}

      {disconnecting && (
        <DisconnectAppDialog
          grant={disconnecting}
          onCancel={() => setDisconnecting(null)}
          onConfirm={() => void confirmDisconnect(disconnecting)}
        />
      )}
    </div>
  );
}
