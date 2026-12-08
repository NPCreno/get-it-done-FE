"use client";

import { useEffect, useRef, useState } from "react";
import { copyEmail } from "../../spy";

/**
 * HC-Spec §5: copies the address and shows "Email copied" under the button for 2s in a polite live region
 * (rendered from the start, so the change is announced). If the clipboard isn't there or fails, it opens mailto:.
 */
export function CopyEmailButton({ email, label, copiedText }: { email: string; label: string; copiedText: string }) {
  const [copied, setCopied] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  useEffect(() => () => clearTimeout(timer.current), []);

  async function onClick() {
    const clipboard = typeof navigator !== "undefined" ? navigator.clipboard : undefined;
    const result = await copyEmail(email, clipboard ? (t) => clipboard.writeText(t) : undefined, (href) => {
      window.location.href = href;
    });
    if (result !== "copied") return;
    setCopied(true);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setCopied(false), 2000);
  }

  return (
    <span className="b-copy">
      <button type="button" className="b-copy-btn" aria-label={label} onClick={onClick}>
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <rect x="9" y="9" width="12" height="12" rx="2" />
          <path d="M5 15V5a2 2 0 0 1 2-2h10" />
        </svg>
      </button>
      <span className="b-copy-status" role="status" aria-live="polite">
        {copied ? copiedText : ""}
      </span>
    </span>
  );
}
