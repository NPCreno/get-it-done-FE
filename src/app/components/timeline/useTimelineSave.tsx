"use client";
import { useCallback, useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Button } from "@/app/components/ui/button";
import { Dialog } from "@/app/components/ui/overlay";
import type { ITask } from "@/app/interface/ITask";
import type { ToastController } from "@/hooks/toastController";
import { isUserFacing } from "@/lib/apiClient";
import { datesItem, runBulk, type BulkItem } from "@/lib/query/bulk";
import { useSetTaskRepeat } from "@/lib/query/mutations";
import { useSessionUserId } from "@/lib/query/queries";
import { settled } from "@/lib/query/unwrap";
import { formatRule, parseRule } from "@/lib/repeatRule";
import { datesOf, dayOfKey, daysText, keyOf, sameSpan, shiftedRule, spanOf, spanText, spokenSpan, type Span } from "@/lib/timeline";

const NO_DATES = { due_date: null, start_date: null };
interface Asked {
  task: ITask;
  was: Span;
  next: Span;
}

/** FEAT-33: saving dates from the timeline. Drawn at once, one toast with Undo; a repeating task asks first. */
export function useTimelineSave(toast: ToastController, announce: (text: string) => void) {
  const qc = useQueryClient();
  const me = useSessionUserId() ?? "";
  const repeat = useSetTaskRepeat();
  /** What is drawn instead of the saved days until they are saved. */
  const [drawn, setDrawn] = useState<ReadonlyMap<string, Span | null>>(new Map());
  const turns = useRef(new Map<string, number>());
  const [asked, setAsked] = useState<Asked | null>(null);
  /** Takes the last change back (Esc after a key moved it). */
  const back = useRef<{ id: string; undo: () => void } | null>(null);

  const draw = useCallback((id: string, span: Span | null) => setDrawn((m) => new Map(m).set(id, span)), []);
  const undraw = useCallback((id: string) => {
    setDrawn((m) => {
      if (!m.has(id)) return m;
      const next = new Map(m);
      next.delete(id);
      return next;
    });
  }, []);

  const send = useCallback(
    async (items: BulkItem[], said: string, spoken: string) => {
      const ids = items.map((i) => i.task.task_id);
      const mine = ids.map((id) => {
        const n = (turns.current.get(id) ?? 0) + 1;
        turns.current.set(id, n);
        return n;
      });
      const run = runBulk(qc, me, items);
      const undo = () => {
        back.current = null;
        void run.then(async (out) => {
          const res = await runBulk(qc, me, out.ok.flatMap(({ item, data }) => item.undo?.(data) ?? []));
          if (res.failure && isUserFacing(res.failure)) toast.failure(res.failure);
          else announce("Put back.");
        });
      };
      if (items.length === 1) back.current = { id: ids[0], undo };
      const out = await run;
      // A newer change of the same task is still drawn.
      ids.forEach((id, i) => turns.current.get(id) === mine[i] && undraw(id));
      if (out.ok.length) {
        toast.success(out.failed.length ? `${said} (${out.ok.length} of ${items.length})` : said, undefined, { label: "Undo", onAction: undo });
        announce(spoken);
      }
      if (out.failure && isUserFacing(out.failure)) toast.failure(out.failure);
    },
    [qc, me, toast, announce, undraw]
  );

  /** `task` as it is saved now. Null: no date any more. */
  const save = useCallback(
    (task: ITask, next: Span | null) => {
      const was = spanOf(task);
      if (sameSpan(was, next)) return undraw(task.task_id);
      if (task.repeat && was && next) {
        draw(task.task_id, next);
        setAsked({ task, was, next });
        return;
      }
      const item = datesItem(task, next ? datesOf(next, task.due_date) : NO_DATES);
      if (!item) return undraw(task.task_id);
      draw(task.task_id, next);
      void send([item], next ? `Moved to ${spanText(next)}` : "No date now", spokenSpan(task.title, next));
    },
    [draw, undraw, send]
  );

  const saveMany = useCallback(
    (list: readonly { task: ITask; next: Span }[], said: string) => {
      const items = list.flatMap(({ task, next }) => datesItem(task, datesOf(next, task.due_date)) ?? []);
      if (items.length) void send(items, said, said);
    },
    [send]
  );

  const all = async ({ task, was, next }: Asked) => {
    const info = task.repeat;
    const rule = parseRule(info?.rrule);
    if (!info || !rule) return;
    const from = dayOfKey(info.occurrence_date);
    const by = next.to - was.to;
    const moved = shiftedRule(rule, from, by);
    if (!moved) return;
    const put = (r: typeof rule, start: string) => settled(repeat.mutateAsync({ taskId: task.task_id, body: { rrule: formatRule(r), start } }));
    const out = await put(moved, keyOf(from + by));
    undraw(task.task_id);
    if (!out.ok) {
      if (isUserFacing(out.failure)) toast.failure(out.failure);
      return;
    }
    const undo = () => {
      back.current = null;
      void put(rule, info.occurrence_date).then((r) => {
        if (!r.ok && isUserFacing(r.failure)) toast.failure(r.failure);
      });
    };
    back.current = { id: task.task_id, undo };
    toast.success(`All coming ones moved by ${daysText(Math.abs(by))}`, undefined, { label: "Undo", onAction: undo });
    announce(spokenSpan(task.title, next));
  };

  const cancel = () => {
    if (asked) undraw(asked.task.task_id);
    setAsked(null);
  };
  const rule = parseRule(asked?.task.repeat?.rrule);
  // Only its creator or the project's owner can change how it repeats, and "the last Friday" has no day after.
  const canAll = !!asked && asked.task.can_delete !== false && !!rule && !!asked.task.repeat && !!shiftedRule(rule, dayOfKey(asked.task.repeat.occurrence_date), asked.next.to - asked.was.to);
  const dialog = (
    <Dialog
      open={!!asked}
      onOpenChange={(o) => !o && cancel()}
      title={`Move ${asked?.task.title ?? ""}?`}
      description={asked ? `It repeats. Move only this one to ${spanText(asked.next)}, or every one still to come.` : undefined}
      footer={
        <>
          <Button variant="ghost" onClick={cancel}>
            Cancel
          </Button>
          {canAll ? (
            <Button
              variant="secondary"
              onClick={() => {
                if (asked) void all(asked);
                setAsked(null);
              }}
            >
              All coming
            </Button>
          ) : null}
          <Button
            variant="primary"
            onClick={() => {
              if (asked) {
                const item = datesItem(asked.task, datesOf(asked.next, asked.task.due_date));
                if (item) void send([item], `Moved to ${spanText(asked.next)}`, spokenSpan(asked.task.title, asked.next));
              }
              setAsked(null);
            }}
          >
            This one
          </Button>
        </>
      }
    />
  );
  return { drawn, draw, undraw, save, saveMany, back, dialog };
}
