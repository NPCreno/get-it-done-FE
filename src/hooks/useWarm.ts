"use client";
import { useEffect } from "react";

/** Fetches a lazy chunk while the page is idle, so what it holds opens at once. `load` must be stable. */
export function useWarm(load: () => Promise<unknown>, on = true): void {
  useEffect(() => {
    if (!on) return;
    const idle = window.requestIdleCallback ?? ((cb: () => void) => window.setTimeout(cb, 1500));
    const cancel = window.cancelIdleCallback ?? window.clearTimeout;
    // Offline or a new release: it is asked for again on open.
    const id = idle(() => void load().catch(() => undefined));
    return () => cancel(id);
  }, [load, on]);
}
