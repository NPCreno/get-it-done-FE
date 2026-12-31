"use client";
import { useCallback, useSyncExternalStore } from "react";

/** Whether a media query matches now; false on the server. */
export function useMediaQuery(query: string): boolean {
  return useSyncExternalStore(
    useCallback(
      (cb: () => void) => {
        if (typeof window === "undefined" || !window.matchMedia) return () => {};
        const mq = window.matchMedia(query);
        mq.addEventListener("change", cb);
        return () => mq.removeEventListener("change", cb);
      },
      [query]
    ),
    () => (typeof window !== "undefined" && !!window.matchMedia ? window.matchMedia(query).matches : false),
    () => false
  );
}
