"use client";
import React, { useState } from "react";
import { useSearchParams } from "next/navigation";
import { requestPasswordResetEmail } from "@/app/api/userRequests";
import { isUserFacing } from "@/lib/apiClient";
import {
  RESET_TABS_COPY,
  resetMethodHref,
  resetMethodOf,
  sendOutcomeOf,
  type ResetMethod,
  type SendOutcome,
} from "@/lib/emailReset";
import type { RecoveryFormValues } from "@/lib/recoveryCodes";
import type { FormikTouched } from "formik";
import { Tabs } from "@/app/components/ui/controls";
import { InlineAlert } from "@/app/components/ui/display";
import ForgotPasswordView from "./ForgotPasswordView";
import RecoveryResetView from "./RecoveryResetView";
import { useFocusOnFailure } from "./authHooks";

const ID_BASE = "reset-method";

/** The real send: the BFF request route. A 503 is "unavailable"; an aborted call shows nothing. */
export async function sendResetEmail(email: string): Promise<SendOutcome> {
  const result = await requestPasswordResetEmail({ email });
  if (!result.ok && !isUserFacing(result)) return { kind: "error", message: "" };
  return sendOutcomeOf(result);
}

export interface ForgotTabsPreview {
  email?: { email: string; sentTo: string | null; error?: string };
  code?: { values: RecoveryFormValues; touched?: FormikTouched<RecoveryFormValues>; error?: string };
  unavailable?: boolean;
}

/**
 * FEAT-02 (plan 69b §2): `/forgot-password` when the BE can send email. Two tabs at the top, "Email me a link"
 * (the default) and "Use a recovery code"; the tab is kept in `?method=email|code` (history entries, so the
 * back button works). A 503 from the request route switches to the code tab with "Email reset isn't available
 * right now." With email off the page renders `RecoveryResetView` alone (no tabs), as before FEAT-02.
 */
export default function ForgotPasswordTabs({
  emailEnabled,
  method: serverMethod,
  preview,
}: {
  emailEnabled: boolean;
  /** The server's reading of `?method=`, used until the client's search params are available. */
  method: ResetMethod;
  /** `/dev/auth` only: the views start in a drawn state and never send. */
  preview?: ForgotTabsPreview;
}) {
  const params = useSearchParams();
  const urlMethod = params ? resetMethodOf(params.get("method"), emailEnabled) : serverMethod;
  // Dev previews have no real URL to follow; they switch tabs in state.
  const [previewMethod, setPreviewMethod] = useState<ResetMethod>(serverMethod);
  const [unavailable, setUnavailable] = useState(preview?.unavailable ?? false);
  const [noteShown, setNoteShown] = useState(0);
  const method = preview ? previewMethod : urlMethod;
  // Focus the note once the code tab is showing (the URL change lands a render after the 503).
  const noteRef = useFocusOnFailure(unavailable && method === "code" ? noteShown : 0);

  if (!emailEnabled) return <RecoveryResetView preview={preview?.code} />;

  const go = (next: ResetMethod, how: "push" | "replace") => {
    if (preview) {
      setPreviewMethod(next);
      return;
    }
    if (next === urlMethod) return;
    const href = resetMethodHref(next, window.location.search);
    // Next syncs useSearchParams with the native history API.
    if (how === "push") window.history.pushState(null, "", href);
    else window.history.replaceState(null, "", href);
  };

  const onSend = async (email: string): Promise<SendOutcome> => {
    const outcome = preview ? ({ kind: "sent" } as const) : await sendResetEmail(email);
    if (outcome.kind === "unavailable") {
      setUnavailable(true);
      setNoteShown((n) => n + 1);
      go("code", "replace");
    }
    return outcome;
  };

  const select = (value: string) => {
    const next: ResetMethod = value === "code" ? "code" : "email";
    if (next === "email") setUnavailable(false);
    go(next, "push");
  };

  // The small print's button unmounts with the code tab; focus moves to the email tab, which stays.
  const switchToEmail = () => {
    select("email");
    document.getElementById(`${ID_BASE}-email`)?.focus();
  };

  return (
    <>
      <Tabs
        idBase={ID_BASE}
        label={RESET_TABS_COPY.label}
        value={method}
        onValueChange={select}
        className="flex w-full"
        tabClassName="flex-1 px-2"
        items={[
          { value: "email", label: RESET_TABS_COPY.email },
          { value: "code", label: RESET_TABS_COPY.code },
        ]}
      />
      <div
        role="tabpanel"
        id={`${ID_BASE}-panel`}
        aria-labelledby={`${ID_BASE}-${method}`}
        className="flex flex-col gap-5"
      >
        {method === "email" ? (
          <ForgotPasswordView key="email" onSend={onSend} preview={preview?.email} />
        ) : (
          <>
            {unavailable ? (
              <InlineAlert ref={noteRef} tabIndex={-1} tone="error">
                {RESET_TABS_COPY.emailUnavailable}
              </InlineAlert>
            ) : null}
            <RecoveryResetView key="code" preview={preview?.code} onUseEmail={switchToEmail} />
          </>
        )}
      </div>
    </>
  );
}
