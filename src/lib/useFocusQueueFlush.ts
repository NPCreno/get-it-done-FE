"use client";
import { useEffect } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { postFocusSession } from "@/app/api/focusRequests";
import { getActiveApiTransport } from "./apiTransport";
import { flushFocusQueue, onFocusSessionQueued } from "./focusQueue";
import { invalidateAll, invalidationsFor } from "./query/invalidation";
import { useSessionUserId } from "./query/queries";

/**
 * R3: flushes the focus-session queue on a signed-in page: when it loads (also right after a login), when a
 * round is queued, and when the browser comes back online. A stored session refreshes the focus numbers.
 * Mounted once, in `MainLayout` (never in `/demo`).
 */
export function useFocusQueueFlush(): void {
  const qc = useQueryClient();
  const userId = useSessionUserId();
  useEffect(() => {
    if (!userId) return;
    const flush = () => {
      if (getActiveApiTransport()) return;
      void flushFocusQueue(postFocusSession).then((stored) => {
        if (stored > 0) void invalidateAll(qc, invalidationsFor("focus-session", userId));
      });
    };
    flush();
    const off = onFocusSessionQueued(flush);
    window.addEventListener("online", flush);
    return () => {
      off();
      window.removeEventListener("online", flush);
    };
  }, [qc, userId]);
}
