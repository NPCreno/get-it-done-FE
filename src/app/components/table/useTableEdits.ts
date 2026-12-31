"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import type { TableColumn } from "@/app/contracts/enums";
import type { ITask } from "@/app/interface/ITask";
import type { ToastController } from "@/hooks/toastController";
import { isUserFacing } from "@/lib/apiClient";
import { settled } from "@/lib/query/unwrap";
import { TABLE_COPY } from "@/lib/tableView";

/** "✓ Saved" stays this long. */
export const SAVED_MS = 1_500;

export interface CellEdit {
  state: "saving" | "saved" | "failed";
  /** What the cell shows meanwhile; null once the lists have it (or took it back). */
  patch: Partial<ITask> | null;
  run: () => void;
}

export interface EditVars {
  task: ITask;
  col: TableColumn;
  /** The new value, shown at once. */
  patch: Partial<ITask>;
  send: () => Promise<unknown>;
}

const keyOf = (taskId: string, col: TableColumn) => `${taskId}:${col}`;

/**
 * FEAT-27: the cells being saved. The new value shows at once; a failure puts the old one back and offers to send it
 * again. Saves of one task go out in the order they were made.
 */
export function useTableEdits(toast: ToastController) {
  const qc = useQueryClient();
  const [edits, setEdits] = useState<ReadonlyMap<string, CellEdit>>(new Map());
  const versions = useRef(new Map<string, number>());
  const queues = useRef(new Map<string, Promise<unknown>>());
  const timers = useRef(new Set<ReturnType<typeof setTimeout>>());
  useEffect(() => {
    const all = timers.current;
    return () => all.forEach(clearTimeout);
  }, []);

  const later = useCallback((ms: number, fn: () => void) => {
    const t = setTimeout(() => {
      timers.current.delete(t);
      fn();
    }, ms);
    timers.current.add(t);
  }, []);

  const commit = useCallback(
    function commit(v: EditVars): void {
      const key = keyOf(v.task.task_id, v.col);
      const version = (versions.current.get(key) ?? 0) + 1;
      versions.current.set(key, version);
      const run = () => commit(v);
      const put = (next: CellEdit | null) => {
        if (versions.current.get(key) !== version) return; // a newer edit of the cell stands
        setEdits((all) => {
          const m = new Map(all);
          if (next) m.set(key, next);
          else m.delete(key);
          return m;
        });
      };
      put({ state: "saving", patch: v.patch, run });
      const before = queues.current.get(v.task.task_id) ?? Promise.resolve();
      const sent = before.then(() => settled(v.send()));
      queues.current.set(v.task.task_id, sent);
      void sent.then((r) => {
        if (queues.current.get(v.task.task_id) === sent) queues.current.delete(v.task.task_id);
        if (!r.ok) {
          put({ state: "failed", patch: null, run });
          if (isUserFacing(r.failure) && versions.current.get(key) === version) toast.failure(r.failure, { label: TABLE_COPY.tryAgain, onAction: run });
          return;
        }
        // The lists are read again once the last change of a burst is in; until then the cell keeps its own value.
        const settle = () => {
          if (qc.isMutating() > 0) {
            put({ state: "saved", patch: v.patch, run });
            later(300, settle);
          } else {
            put({ state: "saved", patch: null, run });
            later(SAVED_MS, () => put(null));
          }
        };
        settle();
      });
    },
    [qc, toast, later]
  );

  const apply = useCallback(
    (t: ITask): ITask => {
      let out = t;
      if (edits.size)
        for (const [key, e] of edits) if (e.patch && key.startsWith(`${t.task_id}:`)) out = { ...out, ...e.patch };
      return out;
    },
    [edits]
  );
  const editOf = useCallback((taskId: string, col: TableColumn) => edits.get(keyOf(taskId, col)), [edits]);
  /** Esc on a failed cell keeps the old value. */
  const dismiss = useCallback((taskId: string, col: TableColumn) => {
    const key = keyOf(taskId, col);
    setEdits((all) => {
      if (all.get(key)?.state !== "failed") return all;
      const m = new Map(all);
      m.delete(key);
      return m;
    });
  }, []);
  return { commit, apply, editOf, dismiss };
}

export type TableEdits = ReturnType<typeof useTableEdits>;
