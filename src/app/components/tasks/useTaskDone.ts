"use client";
import { createContext, useCallback, useContext } from "react";
import { useQueryClient, type QueryClient } from "@tanstack/react-query";
import { isUserFacing } from "@/lib/apiClient";
import { useSetTaskStatus } from "@/lib/query/mutations";
import { useSessionUserId } from "@/lib/query/queries";
import { todaySpec } from "@/lib/query/specs";
import { failureOf } from "@/lib/query/unwrap";
import { browserTimeZone } from "@/lib/whenLabel";
import type { LinkSummary } from "@/app/contracts/linkRows";
import { waitsFor } from "@/lib/links";
import { askDoneAnyway } from "@/lib/linksPanel";
import { localDateIn } from "@/lib/localDay";
import type { ToastController } from "@/hooks/toastController";
import type { Today } from "@/app/contracts/responses";
import { doneToastCopy } from "@/app/components/ui/doneMoment";
import { timerService } from "@/lib/timerService";

/**
 * R1 the done moment, wired into task rows (board 02 "The done moment", plan 55-R1 §3).
 *
 * A row's check marks the task Complete through the status endpoint (optimistic, as before). Once the server
 * has it, the page's toast says "Done. That's N today." with Undo for 5 s; Undo sets the task back to Pending.
 * R6: N is the today query's `doneCount`, read again after the change (it is invalidated anyway). The Today page's
 * subtitle and wins strip read the same query, so the toast and the page can't disagree.
 * Unchecking a done task shows no toast: the row itself changes back.
 */

/** The page's toast, for the task rows under it (Today and the project view provide it). */
export const TaskToastContext = createContext<ToastController | null>(null);

/** Today's count from the today query; null when it can't be read. */
export function doneCountOf(today: Today | undefined): number | null {
  return today ? today.doneCount : null;
}

async function readDoneToday(qc: QueryClient, userId: string): Promise<number | null> {
  if (!userId) return null;
  try {
    const tz = browserTimeZone();
    return doneCountOf(await qc.fetchQuery({ ...todaySpec(userId, tz, localDateIn(tz)), staleTime: 0 }));
  } catch {
    return null;
  }
}

/** The settled toast's sentence; without a count it says only "Done." */
export function doneToastText(doneToday: number | null): string {
  return doneToday !== null && doneToday > 0 ? doneToastCopy(doneToday) : "Done.";
}

/** Undo sets the task back to Pending (board 02: "Undo for 5s"). */
export function undoVarsFor(taskId: string) {
  return { taskId, to: "Pending" as const, from: "Complete" as const };
}

/** The settled step: the toast with the day's count and Undo. */
export function showDoneToast(toast: ToastController, doneToday: number | null, undo: () => void): void {
  toast.success(doneToastText(doneToday), undefined, { label: "Undo", onAction: undo });
}

export interface TaskDoneOptions {
  /** Called with fixed copy when the change failed (the row has rolled back). */
  onError?: (message: string) => void;
}

/** Toggle a task between Pending and Complete with the done moment. FEAT-32: one that still waits for another asks first. */
export function useTaskDone(task: { task_id: string; status: "Pending" | "Complete" | string; links?: LinkSummary | null }, opts: TaskDoneOptions = {}) {
  const qc = useQueryClient();
  const userId = useSessionUserId() ?? "";
  const toast = useContext(TaskToastContext);
  const setStatus = useSetTaskStatus(task.task_id);
  const done = task.status === "Complete";
  const { onError } = opts;

  const fail = useCallback(
    (error: unknown) => {
      const failure = failureOf(error);
      if (!isUserFacing(failure)) return;
      if (onError) onError(failure.message);
      else toast?.failure(failure);
    },
    [onError, toast]
  );

  const undo = useCallback(() => {
    // The row that asked may be gone (Today moved it to "Completed"): mutateAsync settles regardless.
    void setStatus.mutateAsync(undoVarsFor(task.task_id)).catch(fail);
  }, [setStatus, task.task_id, fail]);

  const run = useCallback((before?: () => void) => {
    if (setStatus.isPending) return;
    if (!done) before?.();
    const to = done ? "Pending" : "Complete";
    // mutateAsync, not mutate callbacks: on Today a done row moves to "Completed" and unmounts at once, and
    // TanStack drops a per-call onSuccess after unmount. The promise still settles, so the toast still shows.
    void setStatus
      .mutateAsync({ taskId: task.task_id, to, from: done ? "Complete" : "Pending" })
      .then(async () => {
        // R3: a finished task stops collecting focus.
        if (to === "Complete") timerService.unlinkIfTask(task.task_id);
        if (to !== "Complete" || !toast) return;
        const n = await readDoneToday(qc, userId);
        showDoneToast(toast, n, undo);
      })
      .catch(fail);
  }, [setStatus, done, task.task_id, toast, qc, userId, undo, fail]);

  const { links } = task;
  /** `before` runs as it is marked done (the row holds its place), not when the answer is "Not yet". */
  const toggle = useCallback(
    (before?: () => void) => {
      const waits = done ? [] : waitsFor(links);
      if (waits.length) askDoneAnyway(waits, () => run(before));
      else run(before);
    },
    [done, links, run]
  );

  return { done, toggle, undo, pending: setStatus.isPending };
}
