"use client";
import { useEffect, useId, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { isDemoPath } from "@/lib/appearance";
import { recoveryCodesDemo, useRecoveryCodes } from "@/lib/query/recoveryCodes";
import {
  RECOVERY_NUDGE_COPY as COPY,
  RECOVERY_SECTION_ID,
  dismissRecoveryNudge,
  shouldShowRecoveryNudge,
} from "@/lib/recoveryCodes";

function browserStorage() {
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

/**
 * FEAT-12 (plan 68b §4): a dashboard card for someone with no usable recovery codes: "Set up" goes to Settings →
 * Recovery codes, "Not now" hides it for good on this device (`gid:recovery-nudge-dismissed`). It hides itself
 * once codes exist. Never in `/demo`, where nothing is requested. A card in the page, like "New: pick a look".
 */
export default function RecoveryNudge() {
  const demo = isDemoPath(usePathname()) || recoveryCodesDemo();
  const status = useRecoveryCodes();
  const [storageReady, setStorageReady] = useState(false);
  const [dismissed, setDismissed] = useState(false);
  const titleId = useId();

  // localStorage is browser-only, so the server never renders the card.
  useEffect(() => setStorageReady(true), []);

  if (!storageReady || dismissed) return null;
  if (!shouldShowRecoveryNudge(browserStorage(), demo, demo ? undefined : status.data)) return null;

  const dismiss = () => {
    dismissRecoveryNudge(browserStorage());
    setDismissed(true);
  };

  return (
    <section
      aria-labelledby={titleId}
      className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between p-4 rounded-card border border-th-line bg-th-card text-th-ink font-ui"
    >
      <p id={titleId} className="text-start text-sm font-bold text-th-ink-hd">
        {COPY.text}
      </p>
      <div className="flex shrink-0 flex-wrap gap-2">
        <Link
          href={`/profileSettings#${RECOVERY_SECTION_ID}`}
          className="inline-flex items-center justify-center min-h-[40px] px-4 rounded-btn bg-th-acc text-th-on-acc text-sm font-bold
            focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-th-focus focus-visible:ring-offset-2 ring-offset-[var(--card)]"
        >
          {COPY.setUp}
        </Link>
        <button
          type="button"
          onClick={dismiss}
          className="inline-flex items-center justify-center min-h-[40px] px-4 rounded-btn border border-th-line-acc text-th-btn2-t text-sm font-bold hover:bg-th-btn2-hover
            focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-th-focus focus-visible:ring-offset-2 ring-offset-[var(--card)]"
        >
          {COPY.dismiss}
        </button>
      </div>
    </section>
  );
}
