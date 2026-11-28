"use client";
import { useEffect, useState } from "react";
import { SLOW_MS } from "@/lib/serverWake";
import { formatElapsed } from "@/lib/serverWakeView";
import { useNextFrame, useTicker } from "@/lib/useTicker";
import WakeIcon from "../WakeIcon";

/**
 * UX-03: under a disabled login/signup button, once the submit has been pending for SLOW_MS.
 * Stays until the request ends. Only the text is a live region; the timer is `aria-hidden`.
 * R2: drawn as the kit's inline alert box (sunken, 1 px border, 10 px radius, 12/14 padding, 14/20 text).
 */
export default function WakeHint({ pending }: { pending: boolean }) {
  const [startedAt, setStartedAt] = useState<number | null>(null);
  useEffect(() => {
    setStartedAt(pending ? Date.now() : null);
  }, [pending]);
  const now = useTicker(pending);
  const elapsed = startedAt === null ? 0 : now - startedAt;
  const slow = pending && startedAt !== null && elapsed >= SLOW_MS;
  const textReady = useNextFrame(slow);

  if (!slow) return null;
  return (
    <div
      data-wake-hint
      className="grid grid-cols-[28px_minmax(0,1fr)_auto] items-center gap-2.5 rounded-control border border-border bg-surface-sunken px-[14px] py-3 font-body text-sm leading-5 text-primary"
    >
      <WakeIcon moving small />
      <p role="status" className="text-left">
        {textReady ? "Waking up the server. This can take up to a minute." : ""}
      </p>
      <span aria-hidden="true" className="font-bold tabular-nums text-secondary">
        {formatElapsed(elapsed)}
      </span>
    </div>
  );
}
