"use client";
import dynamic from "next/dynamic";
import { usePathname } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Plus } from "lucide-react";
import { createTaskApi } from "@/app/api/taskRequests";
import ToastHost from "@/app/components/ToastHost";
import { Button } from "@/app/components/ui/button";
import { useToastController } from "@/hooks/useToastController";
import { getActiveApiTransport } from "@/lib/apiTransport";
import { invalidateAll, invalidationsFor } from "@/lib/query/invalidation";
import { useSessionUserId } from "@/lib/query/queries";
import { QUICK_COPY, flushedText, isQuickAddKey, placeOf, refusedText } from "@/lib/quickAdd";
import { flushQuickQueue, readQuickQueue } from "@/lib/quickAddQueue";
import { QuickAddContext } from "./quickAddContext";

const loadHost = () => import("./QuickAddHost");
const QuickAddHost = dynamic(loadHost, { ssr: false });

/** "quick" is the pop-up, "details" the full form it grew into. */
export type QuickMode = "closed" | "quick" | "details";

/** Something is already open over the page: N belongs to it. */
const OVERLAY = '[role="dialog"][data-state="open"], [role="alertdialog"][data-state="open"], [role="menu"], [role="listbox"]';

/**
 * FEAT-24: quick add on every signed-in page. Holds the light parts (the N key, the phone's round +, the toast and
 * the tasks waiting for a connection); the pop-up itself is its own chunk, fetched when the page is idle.
 */
export default function QuickAddProvider({ children }: { children: React.ReactNode }) {
  const pathname = usePathname() ?? "";
  const place = useMemo(() => placeOf(pathname), [pathname]);
  const toast = useToastController();
  const qc = useQueryClient();
  const userId = useSessionUserId();
  const [mode, setMode] = useState<QuickMode>("closed");
  const [session, setSession] = useState(0);
  const opener = useRef<HTMLElement | null>(null);

  const open = useCallback(() => {
    opener.current = document.activeElement as HTMLElement | null;
    setSession((s) => s + 1);
    setMode("quick");
  }, []);

  useEffect(() => {
    const idle = window.requestIdleCallback ?? ((cb: () => void) => window.setTimeout(cb, 1500));
    const cancel = window.cancelIdleCallback ?? window.clearTimeout;
    // Offline or a new release: it is asked for again on open.
    const id = idle(() => void loadHost().catch(() => undefined));
    return () => cancel(id);
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (!isQuickAddKey(e) || document.querySelector(OVERLAY)) return;
      e.preventDefault(); // or the "n" lands in the box
      open();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open]);

  const flush = useCallback(() => {
    if (!userId || getActiveApiTransport() || !readQuickQueue().some((i) => i.userId === userId)) return;
    const run = async () => {
      const { added, refused } = await flushQuickQueue(userId, createTaskApi);
      if (added) void invalidateAll(qc, invalidationsFor("task", userId));
      if (refused.length) toast.error(refusedText(refused));
      else if (added) toast.success(flushedText(added));
    };
    // One tab sends at a time, or a task could be added twice.
    void (navigator.locks ? navigator.locks.request("gid:quick-add-queue", run) : run()).catch(() => undefined);
  }, [qc, userId, toast]);

  useEffect(() => {
    flush();
    window.addEventListener("online", flush);
    return () => window.removeEventListener("online", flush);
  }, [flush]);

  return (
    <QuickAddContext.Provider value={open}>
      {children}
      {/* The last rows can scroll clear of the round button. */}
      <div aria-hidden="true" className="h-16 md:hidden" />
      <Button
        size="icon"
        aria-label={QUICK_COPY.label}
        onClick={open}
        className="fixed bottom-[calc(20px+env(safe-area-inset-bottom))] right-4 z-30 size-14 rounded-full shadow-overlay md:hidden [html[data-selecting]_&]:hidden [&_svg]:size-6"
      >
        <Plus aria-hidden="true" strokeWidth={2} />
      </Button>
      {/* While the pop-up is open it shows the toast itself, inside its focus trap. */}
      {mode === "quick" ? null : <ToastHost controller={toast} />}
      {session > 0 ? (
        <QuickAddHost key={session} mode={mode} setMode={setMode} place={place} toast={toast} openerRef={opener} onQueued={flush} reopen={open} />
      ) : null}
    </QuickAddContext.Provider>
  );
}
