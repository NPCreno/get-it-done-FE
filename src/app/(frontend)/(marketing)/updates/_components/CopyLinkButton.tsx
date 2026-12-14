"use client";

import { createContext, useContext, useEffect, useRef, useState } from "react";
import { updatesPath } from "@/features/updates/select";
import { FOCUS, LinkIcon } from "./parts";

/**
 * UPD-01 (handover §8): copies the absolute `/updates/x.y.z` URL. The page shows "Link copied" for 1.5 s through one
 * `aria-live="polite"` region (`UpdatesAnnouncer`). Without clipboard access, a read-only field with the URL opens,
 * selected, so it can be copied by hand.
 */
export const AnnounceContext = createContext<(message: string) => void>(() => undefined);

export function CopyLinkButton({ version }: { version: string }) {
  const announce = useContext(AnnounceContext);
  const [fallbackUrl, setFallbackUrl] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (fallbackUrl) inputRef.current?.select();
  }, [fallbackUrl]);

  async function copy() {
    const url = new URL(updatesPath(version), window.location.origin).toString();
    try {
      if (!navigator.clipboard?.writeText) throw new Error("no clipboard");
      await navigator.clipboard.writeText(url);
      setFallbackUrl(null);
      announce("Link copied");
    } catch {
      setFallbackUrl(url);
    }
  }

  return (
    <span className="relative inline-flex">
      <button
        type="button"
        onClick={copy}
        aria-label={`Copy link to ${version}`}
        className={`grid h-11 w-11 place-items-center rounded-full text-secondary hover:bg-surface-sunken hover:text-primary md:h-8 md:w-8 ${FOCUS}`}
      >
        <LinkIcon />
      </button>
      {fallbackUrl ? (
        <input
          ref={inputRef}
          readOnly
          value={fallbackUrl}
          aria-label={`Link to ${version}`}
          onBlur={() => setFallbackUrl(null)}
          className={`absolute left-0 top-full z-10 mt-1 w-[260px] rounded-[6px] border border-border-strong bg-surface-raised px-2 py-1.5 text-[13px] text-primary shadow-raised ${FOCUS}`}
        />
      ) : null}
    </span>
  );
}

/** The page's polite live region and the visible toast. Messages clear after 1.5 s. */
export function UpdatesAnnouncer({ message }: { message: string }) {
  return (
    <div aria-live="polite" role="status" className="pointer-events-none fixed inset-x-0 bottom-6 z-30 flex justify-center px-5">
      {message ? (
        <span className="rounded-full bg-[color:var(--text-primary)] px-4 py-2 text-[14px] font-semibold text-[color:var(--surface)] shadow-overlay">{message}</span>
      ) : null}
    </div>
  );
}
