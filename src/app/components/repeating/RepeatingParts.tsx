"use client";
import { useEffect, useRef, useState } from "react";
import { Check, Repeat, X } from "lucide-react";
import { Popover, PopoverContent, PopoverTrigger } from "@/app/components/shadcn/popover";
import { Button } from "@/app/components/ui/button";
import type { ITask } from "@/app/interface/ITask";
import type { ToastController } from "@/hooks/toastController";
import { isUserFacing } from "@/lib/apiClient";
import { useCreateSubTask, useDeleteTask, useSetSubTaskStatus, useSetTaskStatus } from "@/lib/query/mutations";
import { failureOf, settled } from "@/lib/query/unwrap";
import { REPEAT_COPY, PROGRESS_BAR_MAX, fullDayLabel, missedText, progressText, repeatProgress, repeatWords, type RepeatRow } from "@/lib/repeating";
import { cn } from "@/lib/utils";
import { DONE_SETTLE_MS } from "@/app/components/projects/projectPage";

/** BUG-10 B: the pieces a repeating row is made of, shared by the project page and the board block. */

export type RepeatTask = RepeatRow<ITask>;

/**
 * FEAT-25: a 24 px bordered chip with the repeat icon. Inside a narrow `repeat` container (a board column's row) it
 * says it shorter; a screen reader always hears the whole rule.
 */
export function RepeatBadge({ task, className }: { task: RepeatTask; className?: string }) {
  const words = repeatWords(task.repeat);
  return (
    <span
      className={cn(
        "inline-flex h-6 max-w-full items-center gap-1 whitespace-nowrap rounded-full border border-border-strong px-2 font-body text-xs font-bold leading-4 text-primary",
        className
      )}
    >
      <Repeat aria-hidden="true" strokeWidth={2.5} className="size-3 shrink-0" />
      <span className="sr-only">{words.full}</span>
      <span aria-hidden="true" className="truncate [@container_repeat_(max-width:260px)]:hidden">
        {words.long}
      </span>
      <span aria-hidden="true" className="hidden truncate [@container_repeat_(max-width:260px)]:inline">
        {words.short}
      </span>
    </span>
  );
}

/** FEAT-25: "3 of 6" of a repeat that ends after N times, with a small square per time while they fit. */
export function RepeatProgress({ task }: { task: RepeatTask }) {
  const p = repeatProgress(task);
  if (!p) return null;
  return (
    <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
      {p.total <= PROGRESS_BAR_MAX ? (
        <span aria-hidden="true" className="inline-flex gap-0.5">
          {Array.from({ length: p.total }, (_, i) => (
            <span key={i} className={cn("size-2 rounded-[2px] border", i < p.done ? "border-[var(--done-fill)] bg-[var(--done-fill)]" : "border-border-strong")} />
          ))}
        </span>
      ) : null}
      {progressText(p)}
    </span>
  );
}

/** FEAT-25: in the row's place once its last time is ticked, before it moves to the done tasks. */
export function RepeatFinished({ task }: { task: RepeatTask }) {
  return (
    <li role="status" data-task-id={task.task_id} className="flex min-h-[60px] items-center gap-3 border-t border-border bg-accent-subtle px-3 py-2.5 first:border-t-0">
      <span aria-hidden="true" className="grid size-9 shrink-0 place-items-center rounded-full bg-[var(--done-fill)] text-[var(--on-done-fill)]">
        <Check strokeWidth={3} className="size-5" />
      </span>
      <span className="min-w-0 break-words text-sm leading-5 text-primary">
        <b className="block text-base leading-6">All {task.repeat.progress?.total} done. Nice run!</b>“{task.title}” finished its schedule and moved to Done.
      </span>
    </li>
  );
}

/** The last time's own tick plays first, then the message takes the row's place. */
export function useFinishedMessage(finished: boolean): boolean {
  const [shown, setShown] = useState(false);
  useEffect(() => {
    if (!finished) return;
    const t = setTimeout(() => setShown(true), DONE_SETTLE_MS);
    return () => {
      clearTimeout(t);
      setShown(false);
    };
  }, [finished]);
  return finished && shown;
}

/**
 * "N missed" (28 px, red border). Opens a popover anchored under it with each missed day: Done ticks that day's
 * copy late, Skip removes it (the generator never brings a removed day back). Skip all removes every one.
 */
export function MissedChip({ task, toast }: { task: RepeatTask; toast: ToastController | null }) {
  const [open, setOpen] = useState(false);
  // Days acted on are hidden at once; the refetch drops them for good.
  const [gone, setGone] = useState<ReadonlySet<string>>(new Set());
  const setStatus = useSetTaskStatus(task.task_id);
  const remove = useDeleteTask();
  const closeRef = useRef<HTMLButtonElement>(null);
  const missed = task.repeat.missed.filter((m) => !gone.has(m.task_id));
  if (missed.length === 0) return null;

  const hide = (ids: string[]) => setGone((g) => new Set([...g, ...ids]));
  const unhide = (ids: string[]) =>
    setGone((g) => {
      const next = new Set(g);
      ids.forEach((id) => next.delete(id));
      return next;
    });
  const fail = (error: unknown) => {
    const failure = failureOf(error);
    if (toast && isUserFacing(failure)) toast.failure(failure);
  };

  const markDone = (id: string) => {
    hide([id]);
    setStatus.mutate({ taskId: id, to: "Complete", from: "Pending" }, { onError: (e) => (unhide([id]), fail(e)) });
  };
  const skip = async (ids: string[]) => {
    hide(ids);
    for (const id of ids) {
      const r = await settled(remove.mutateAsync(id));
      if (!r.ok) {
        unhide([id]);
        if (toast && isUserFacing(r.failure)) toast.failure(r.failure);
      }
    }
  };
  const left = missed.length;

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <button
          type="button"
          aria-label={`${missedText(left)} for ${task.title}`}
          className="relative inline-flex h-7 items-center whitespace-nowrap rounded-full border border-error px-2.5 font-body text-xs font-bold leading-4 text-error before:absolute before:-inset-2 before:content-[''] hover:bg-surface-sunken focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus-ring"
        >
          {missedText(left)}
        </button>
      </PopoverTrigger>
      <PopoverContent
        align="end"
        className="w-[280px] rounded-card border-border bg-surface-raised p-0 text-primary"
        onOpenAutoFocus={(e) => {
          e.preventDefault();
          closeRef.current?.focus();
        }}
      >
        <div className="flex items-center justify-between gap-2 border-b border-border py-1 pl-4 pr-1">
          <p className="min-w-0 truncate text-sm font-bold leading-5">
            {task.title} · {missedText(left)}
          </p>
          <Button ref={closeRef} variant="ghost" size="icon" aria-label="Close" onClick={() => setOpen(false)}>
            <X aria-hidden="true" strokeWidth={2} />
          </Button>
        </div>
        <ul aria-label={`Missed days of ${task.title}`}>
          {missed.map((m) => (
            <li key={m.task_id} className="flex min-h-11 items-center gap-1 border-t border-border py-1 pl-4 pr-2 first:border-t-0">
              <span className="flex-1 text-sm leading-5">{fullDayLabel(m.date)}</span>
              <Button variant="secondary" size="sm" onClick={() => markDone(m.task_id)} aria-label={`Done for ${fullDayLabel(m.date)}`}>
                Done
              </Button>
              <Button variant="ghost" size="sm" onClick={() => void skip([m.task_id])} aria-label={`Skip ${fullDayLabel(m.date)}`}>
                Skip
              </Button>
            </li>
          ))}
        </ul>
        <div className="flex items-center justify-between gap-2 border-t border-border py-1 pl-4 pr-3">
          <span className="text-xs leading-4 text-secondary">{REPEAT_COPY.missedFootnote}</span>
          <Button
            variant="text"
            onClick={() => {
              void skip(missed.map((m) => m.task_id));
              setOpen(false);
            }}
          >
            {REPEAT_COPY.skipAll}
          </Button>
        </div>
      </PopoverContent>
    </Popover>
  );
}

/**
 * The subtasks under an expanded row (BD-Rows): indent 56, a 2 px line on the left, 44 px rows, "+ Add subtask"
 * and "Ticks reset each repeat". They belong to today's copy; the next copy starts with fresh ticks.
 */
export function RepeatSubtasks({ task, toast }: { task: RepeatTask; toast: ToastController | null }) {
  const setSub = useSetSubTaskStatus(task.task_id);
  const create = useCreateSubTask(task.task_id);
  const [adding, setAdding] = useState(false);
  const [title, setTitle] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (adding) inputRef.current?.focus();
  }, [adding]);
  const subs = task.subInstances ?? [];
  const fail = (error: unknown) => {
    const failure = failureOf(error);
    if (toast && isUserFacing(failure)) toast.failure(failure);
  };
  const add = () => {
    const t = title.trim();
    if (!t || create.isPending) return;
    create.mutate(
      { task_id: task.task_id, title: t, status: "Pending" },
      { onSuccess: () => setTitle(""), onError: fail }
    );
  };
  return (
    <div className="ml-14 border-l-2 border-border pb-1 pl-3">
      <ul aria-label={`Subtasks of ${task.title}`}>
        {subs.map((s) => {
          const done = s.status === "Complete";
          return (
            <li key={s.taskSubInstance_id} className="flex min-h-11 items-center gap-2.5">
              <input
                id={`rsub-${s.taskSubInstance_id}`}
                type="checkbox"
                checked={done}
                disabled={setSub.isPending}
                onChange={() =>
                  setSub.mutate({ taskId: task.task_id, subtaskId: s.taskSubInstance_id, to: done ? "Pending" : "Complete" }, { onError: fail })
                }
                className="size-5 shrink-0 cursor-pointer appearance-none rounded-[6px] border border-border-strong bg-surface-raised checked:border-accent-fill checked:bg-accent-fill disabled:opacity-45"
              />
              <label htmlFor={`rsub-${s.taskSubInstance_id}`} className={cn("min-w-0 flex-1 cursor-pointer text-sm leading-5", done && "text-secondary line-through")}>
                {s.title}
              </label>
            </li>
          );
        })}
      </ul>
      {adding ? (
        <form
          className="flex min-h-11 items-center gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            add();
          }}
        >
          <label htmlFor={`rsub-new-${task.task_id}`} className="sr-only">
            New subtask
          </label>
          <input
            ref={inputRef}
            id={`rsub-new-${task.task_id}`}
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            onKeyDown={(e) => e.key === "Escape" && setAdding(false)}
            placeholder="Subtask"
            autoComplete="off"
            className="min-h-9 min-w-0 flex-1 rounded-field border border-border-strong bg-surface-raised px-2.5 text-sm"
          />
          <Button size="sm" type="submit" aria-disabled={create.isPending || undefined}>
            Add
          </Button>
        </form>
      ) : (
        <div className="flex min-h-11 flex-wrap items-center gap-x-4">
          <Button variant="text" onClick={() => setAdding(true)}>
            + Add subtask
          </Button>
          <span className="text-xs leading-4 text-secondary">{REPEAT_COPY.subtasksReset}</span>
        </div>
      )}
    </div>
  );
}
