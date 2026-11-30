"use client";
import { useId, useRef, useState } from "react";
import { Button } from "@/app/components/ui/button";
import { SettingsSection } from "@/app/components/settings/SettingsSection";
import { SETTINGS_COPY } from "@/app/components/settings/settingsCopy";
import LoadError from "@/app/components/LoadError";
import { API_TOKEN_RULES } from "@/app/contracts/common";
import type { ApiToken } from "@/app/contracts/responses";
import type { ToastController } from "@/hooks/toastController";
import { focusFallback } from "@/lib/focusFallback";
import { mcpServerUrl } from "@/lib/mcpSetup";
import { activeCount, useApiTokens, useRevokeApiToken } from "@/lib/query/apiTokens";
import { isEmptyList } from "@/lib/query/emptiness";
import { loadStateOf } from "@/lib/query/loadState";
import { settled } from "@/lib/query/unwrap";
import CopyButton from "./CopyButton";
import CreateTokenDialog, { type NewToken } from "./CreateTokenDialog";
import RevokeTokenDialog from "./RevokeTokenDialog";
import TokenCreatedDialog from "./TokenCreatedDialog";
import ConnectedAppsList from "./ConnectedAppsList";
import { CONNECTOR_STEPS, LIMIT_REACHED_COPY, STATUS_LABEL, tokenDate, WAKE_UP_RETRY_COPY } from "./tokenCopy";

// Read once at build time, like every other use of the public API URL.
const SERVER_URL = mcpServerUrl(process.env.NEXT_PUBLIC_API_URL);

const STATUS_CLASS: Record<ApiToken["status"], string> = {
  active: "bg-th-tag-ok-bg text-th-tag-ok-t",
  expired: "bg-th-tag-off-bg text-th-tag-off-t",
  revoked: "bg-th-tag-err-bg text-th-tag-err-t",
};

/**
 * FEAT-07 "Connect an AI assistant": server URL, the claude.ai connector steps and the token list, create and
 * revoke; then FEAT-07d "Connected apps". R4: two Settings sections in board 11's layout, restyled with the kit;
 * behaviour unchanged.
 */
export default function ApiTokensSection({ toast }: { toast: ToastController }) {
  const query = useApiTokens();
  const state = loadStateOf(query, isEmptyList);
  const revoke = useRevokeApiToken();
  const [creating, setCreating] = useState(false);
  /** The new secret, in memory only until the "created" dialog closes. */
  const [created, setCreated] = useState<NewToken | null>(null);
  const [revoking, setRevoking] = useState<ApiToken | null>(null);
  const headingId = useId();
  const headingRef = useRef<HTMLHeadingElement>(null);
  const createButtonRef = useRef<HTMLButtonElement>(null);
  const urlRef = useRef<HTMLInputElement>(null);

  const tokens = state.status === "ready" ? state.data : [];
  const full = activeCount(tokens) >= API_TOKEN_RULES.maxActive;
  const muted = "text-secondary";
  const border = "border-border";
  const appsHeadingRef = useRef<HTMLHeadingElement>(null);

  const confirmRevoke = async (token: ApiToken) => {
    setRevoking(null);
    // The row's Revoke button goes away at once (optimistic), so focus needs somewhere to land.
    focusFallback(headingRef);
    const result = await settled(revoke.mutateAsync(token.id));
    if (result.ok) toast.success("Token revoked", "Any assistant using it has stopped working");
    else toast.failure(result.failure);
  };

  return (
    <>
    <SettingsSection
      id={headingId}
      headingRef={headingRef}
      title={SETTINGS_COPY.apiTokens.title}
      description={SETTINGS_COPY.apiTokens.description}
    >
      <p className="text-sm leading-5 text-secondary">
        Your AI assistant (Claude, Claude Code, Cursor and others) can read and manage your tasks and projects. Deletes
        can be recovered. Treat a token like a password: anyone who has it can use your account through an assistant.
      </p>

      {SERVER_URL && (
        <div className="flex flex-col gap-1">
          <div className="flex items-end justify-between gap-2">
            <label htmlFor={`${headingId}-url`} className="text-sm font-bold leading-5">
              Server URL
            </label>
            <CopyButton text={SERVER_URL} what="the server URL" target={urlRef} />
          </div>
          <input
            ref={urlRef}
            id={`${headingId}-url`}
            readOnly
            value={SERVER_URL}
            onFocus={(e) => e.currentTarget.select()}
            className="min-h-11 w-full rounded-field border border-border-strong bg-surface-sunken px-3.5 font-mono text-xs text-primary focus-visible:[outline-style:solid] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus-ring"
          />
        </div>
      )}

      {SERVER_URL && (
        <div className="flex flex-col gap-1">
          <h3 className="font-heading text-base leading-[22px] [font-weight:var(--w-heading)]">Add it to claude.ai</h3>
          <p className={`text-sm leading-5 ${muted}`}>
            Works in claude.ai and the Claude desktop and phone apps. No token needed: you sign in and approve here.
          </p>
          <ol className="list-decimal pl-5 text-sm leading-5">
            {CONNECTOR_STEPS.map((step) => (
              <li key={step}>{step}</li>
            ))}
          </ol>
          <p className={`text-xs leading-4 ${muted}`}>{WAKE_UP_RETRY_COPY}</p>
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-col">
          <h3 className="font-heading text-base leading-[22px] [font-weight:var(--w-heading)]">Your tokens</h3>
          <p className={`text-sm leading-5 ${muted}`}>For Claude Code, Cursor and other assistants that take a token.</p>
        </div>
        <Button ref={createButtonRef} size="sm" onClick={() => setCreating(true)} disabled={full}>
          Create token
        </Button>
      </div>
      {full && <p className={`text-sm leading-5 ${muted}`}>{LIMIT_REACHED_COPY}</p>}

      {state.status === "loading" ? (
        <p role="status" className={`text-sm ${muted}`}>
          Loading your tokens…
        </p>
      ) : state.status === "error" ? (
        <LoadError
          widget="your tokens"
          failure={state.failure}
          onRetry={() => void query.refetch()}
          retrying={query.isFetching}
        />
      ) : state.status === "empty" ? (
        <p className={`text-sm ${muted}`}>No tokens yet.</p>
      ) : (
        <>
          {state.refreshFailure && (
            <LoadError
              widget="your tokens"
              failure={state.refreshFailure}
              onRetry={() => void query.refetch()}
              retrying={query.isFetching}
              variant="compact"
            />
          )}
          {/* `relative` (BUG-06): the table is wider than a phone; its `sr-only` (absolute) caption and
              "Actions" label must overflow this scroller, not the page's scroll box. */}
          <div className="relative overflow-x-auto">
            <table className="w-full min-w-[560px] border-collapse text-sm">
              <caption className="sr-only">Your personal access tokens</caption>
              <thead>
                <tr className={`border-b text-left ${border} ${muted}`}>
                  <th scope="col" className="py-2 pr-3 font-normal">Name</th>
                  <th scope="col" className="py-2 pr-3 font-normal">Created</th>
                  <th scope="col" className="py-2 pr-3 font-normal">Last used</th>
                  <th scope="col" className="py-2 pr-3 font-normal">Expires</th>
                  <th scope="col" className="py-2 pr-3 font-normal">Status</th>
                  <th scope="col" className="py-2 font-normal"><span className="sr-only">Actions</span></th>
                </tr>
              </thead>
              <tbody>
                {tokens.map((t) => (
                  <tr key={t.id} className={`border-b last:border-b-0 ${border}`}>
                    <th scope="row" className="max-w-[200px] truncate py-2 pr-3 text-left font-bold" title={t.name}>
                      {t.name}
                    </th>
                    <td className="whitespace-nowrap py-2 pr-3">{tokenDate(t.created_at)}</td>
                    <td className="whitespace-nowrap py-2 pr-3">{tokenDate(t.last_used_at)}</td>
                    <td className="whitespace-nowrap py-2 pr-3">{tokenDate(t.expires_at)}</td>
                    <td className="py-2 pr-3">
                      <span className={`rounded-full px-2 py-0.5 text-xs font-bold ${STATUS_CLASS[t.status]}`}>{STATUS_LABEL[t.status]}</span>
                    </td>
                    <td className="py-2 text-right">
                      {t.status === "active" && (
                        <Button variant="secondary" size="sm" onClick={() => setRevoking(t)} aria-label={`Revoke ${t.name}`}>
                          Revoke
                        </Button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}


      {creating && (
        <CreateTokenDialog
          toast={toast}
          onClose={() => setCreating(false)}
          onCreated={(c) => {
            setCreating(false);
            setCreated(c);
          }}
        />
      )}
      {created && (
        <TokenCreatedDialog
          created={created}
          serverUrl={SERVER_URL}
          onClose={() => setCreated(null)}
          returnFocus={createButtonRef}
        />
      )}
      {revoking && (
        <RevokeTokenDialog
          token={revoking}
          onCancel={() => setRevoking(null)}
          onConfirm={() => void confirmRevoke(revoking)}
        />
      )}
    </SettingsSection>

    <SettingsSection
      id={`${headingId}-apps`}
      headingRef={appsHeadingRef}
      title={SETTINGS_COPY.connectedApps.title}
      description={SETTINGS_COPY.connectedApps.description}
    >
      <ConnectedAppsList toast={toast} headingRef={appsHeadingRef} />
    </SettingsSection>
    </>
  );
}
