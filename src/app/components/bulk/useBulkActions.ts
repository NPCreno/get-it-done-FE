"use client";
import { useCallback } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { isUserFacing } from "@/lib/apiClient";
import { BULK_COPY, partText, undoFailedText } from "@/lib/bulk";
import { runBulk, type BulkItem, type BulkOutcome } from "@/lib/query/bulk";
import { useSessionUserId } from "@/lib/query/queries";
import { timerService } from "@/lib/timerService";
import { FOLD_MS, calmMotion, playDoneBurst } from "./doneBurst";
import type { BulkApi, RowNote } from "./useBulkSelect";

export interface BulkJob {
  items: readonly BulkItem[];
  /** The toast: "8 tasks moved to Fri, Jan 1". */
  said: (n: number) => string;
  /** What was left alone, and why. */
  why?: string | null;
  /** What stays selected once all of it is saved (left out: everything). */
  keep?: { ids: readonly string[]; note?: RowNote };
  /** The done moment. */
  done?: boolean;
  /** Finished or gone tasks collect no more focus time. */
  unlink?: boolean;
}

const FAILED_MS = 10_000;
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
const idsOf = (items: readonly BulkItem[]) => items.map((i) => i.task.task_id);

/** Runs one action over the selected tasks: drawn at once, one toast with one Undo, and what failed can be tried again. */
export function useBulkActions(api: BulkApi): (job: BulkJob) => Promise<void> {
  const qc = useQueryClient();
  const me = useSessionUserId() ?? "";
  const { toast, setBusy, fold, settle, say } = api;

  return useCallback(
    async (job: BulkJob) => {
      const total = job.items.length;
      if (!total) {
        toast?.success(BULK_COPY.nothing, job.why ?? undefined);
        return;
      }
      const undo = (ok: BulkOutcome["ok"]) => async () => {
        const back = ok.flatMap(({ item, data }) => item.undo?.(data) ?? []);
        const out = await runBulk(qc, me, back);
        if (!out.failed.length) say(BULK_COPY.undoneLive);
        else if (out.failure && isUserFacing(out.failure)) toast?.error(undoFailedText(out.failed.length));
      };
      const run = async (items: readonly BulkItem[], before: BulkOutcome["ok"]): Promise<void> => {
        setBusy(true);
        const out = await runBulk(qc, me, items);
        setBusy(false);
        fold(null);
        const ok = [...before, ...out.ok];
        if (job.unlink) for (const { item } of out.ok) timerService.unlinkIfTask(item.task.task_id);
        const canUndo = ok.some(({ item, data }) => item.undo?.(data));
        const undoAction = canUndo ? { label: BULK_COPY.undo, onAction: () => void undo(ok)() } : undefined;
        if (!out.failed.length) {
          if (job.keep) settle(job.keep.ids, job.keep.note);
          toast?.success(job.said(ok.length), job.why ?? undefined, undoAction);
          return;
        }
        settle(idsOf(out.failed), "failed");
        if (out.failure && !isUserFacing(out.failure)) return;
        toast?.show(
          { title: partText(ok.length, total), tone: "warning", action: { label: BULK_COPY.tryAgain, onAction: () => void run(out.failed, ok) }, second: undoAction },
          { displayMs: FAILED_MS }
        );
      };
      if (job.done) {
        new Audio("/soundfx/3.mp3").play().catch(() => undefined);
        navigator.vibrate?.(15);
        if (!calmMotion()) {
          // A repeating row stays in its list.
          fold(new Set(idsOf(job.items.filter((i) => !i.task.repeat))));
          setBusy(true);
          await sleep(FOLD_MS);
        }
        playDoneBurst(total);
      }
      await run(job.items, []);
    },
    [qc, me, toast, setBusy, fold, settle, say]
  );
}
