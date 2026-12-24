"use client";
import { useRef, useState, type RefObject } from "react";
import { Check, Flame } from "lucide-react";
import { Dialog as Root, DialogContent, DialogDescription, DialogTitle } from "@/app/components/shadcn/dialog";
import type { Streak, Today, TodayLeft } from "@/app/contracts/responses";
import type { ToastController } from "@/hooks/toastController";
import { isUserFacing } from "@/lib/apiClient";
import { moveToTomorrow } from "@/lib/moveToTomorrow";
import { useUpdateTask } from "@/lib/query/mutations";
import { failureOf } from "@/lib/query/unwrap";
import { browserTimeZone } from "@/lib/whenLabel";
import { cn } from "@/lib/utils";
import { WRAP_COPY, longDateLabel, ofDoneToday, streakLine } from "./wrapCopy";
import { LAYER } from "@/app/components/ui/layers";

/*
 * RD-5 "Wrap up the day" (board 19, plan 57b §2): Radix dialog (focus trap, Esc, focus back to the opener) over
 * the scrim; below 600 px a bottom sheet, like R5. Every value is board 19's `.dw` CSS through the theme tokens:
 * 472 px (the 520 frame less its 24 px), padding 28, gap 18, radius --mr-dw-r. The date, title and number stay at
 * the top and "Close the day" at the bottom; a long list scrolls between them. It changes no data except
 * "Move to tomorrow", whose toast (with Undo) is the page's.
 */

export const WRAP_CLASSES = {
  overlay: cn(
    `fixed inset-0 ${LAYER.dialog} grid place-items-center overflow-y-auto bg-scrim p-6`,
    "data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=open]:fade-in-0 data-[state=closed]:fade-out-0 duration-slow",
    "max-[599px]:items-end max-[599px]:justify-items-stretch max-[599px]:px-0 max-[599px]:pb-0 max-[599px]:pt-6"
  ),
  content: cn(
    "flex max-h-[calc(100dvh-48px)] w-[472px] max-w-full flex-col gap-[18px] rounded-[var(--mr-dw-r)] bg-th-card p-7 text-th-ink shadow-overlay",
    "text-[15px] font-medium leading-[23px] [font-family:var(--f-body)]",
    "data-[state=open]:animate-in data-[state=open]:zoom-in-[.98] motion-reduce:data-[state=open]:zoom-in-100 duration-slow",
    "max-[599px]:max-h-[calc(100dvh-24px)] max-[599px]:w-full max-[599px]:rounded-b-none max-[599px]:px-5 max-[599px]:pb-6",
    "max-[599px]:data-[state=open]:zoom-in-100 max-[599px]:data-[state=open]:slide-in-from-bottom motion-reduce:data-[state=open]:slide-in-from-bottom-0"
  ),
  /** `.date`: 13/18, 800, .08em, capitals, --txt2. */
  date: "text-[13px] font-extrabold uppercase leading-[18px] tracking-[.08em] text-th-ink2",
  /** `.h`: the theme's heading face at 40 × --big, line 1.05. */
  title:
    "[font-family:var(--f-head)] [font-weight:var(--w-head)] [font-size:calc(40px*var(--big))] leading-[1.05] [letter-spacing:var(--ls-head)]",
  /** `.h em`: --acc-t, upright (italic in Field notes). */
  em: "text-th-acc-t [font-style:var(--mr-em-style)]",
  /** `.dw-n`: 64 × --big, line 1, -.03em; the tail at .32em in the body face. */
  number:
    "[font-family:var(--f-head)] [font-weight:var(--w-head)] [font-size:calc(64px*var(--big))] leading-none tracking-[-.03em]",
  numberTail: "ml-2 text-[.32em] font-bold tracking-normal text-th-ink2 [font-family:var(--f-body)]",
  body: "-mx-1 flex min-h-0 flex-col gap-[18px] overflow-y-auto px-1",
  /** `.done-l li`: 8 px rows with a top rule (none on the first), 600. */
  doneRow: "flex items-center gap-2.5 border-t border-solid border-th-line py-2 font-semibold first:border-t-0",
  /** `.ck`: the 20 px green check. */
  check: "grid size-5 shrink-0 place-items-center rounded-full bg-th-ok text-th-on-ok",
  /** `.streak`: the --hi bar with the flame. */
  streak: "flex items-center gap-3 rounded-[calc(var(--r-card)-8px)] bg-th-hi px-3.5 py-3 font-bold text-th-on-hi",
  /** `.left`: a --page row, 14/20. */
  left: "flex items-center justify-between gap-2.5 rounded-[calc(var(--r-card)-8px)] bg-th-page px-3.5 py-3 text-sm leading-5",
  /** `.btn.btn-s` at 40 px, 14 px type. */
  move: cn(
    "inline-flex min-h-10 shrink-0 items-center justify-center whitespace-nowrap rounded-[var(--r-ctl)] border border-solid border-th-strong bg-th-card px-3.5",
    "text-sm font-bold leading-none text-th-ink [font-family:var(--f-body)] hover:bg-th-page disabled:cursor-not-allowed disabled:opacity-45",
    "focus-visible:[outline-style:solid] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus-ring"
  ),
  /** `.btn.btn-p`: 48 px, the accent. */
  close: cn(
    "inline-flex min-h-12 shrink-0 items-center justify-center whitespace-nowrap rounded-[var(--r-ctl)] bg-th-acc px-5",
    "text-[15px] font-bold leading-none text-th-on-acc [font-family:var(--f-body)] hover:brightness-95",
    "focus-visible:[outline-style:solid] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus-ring"
  ),
} as const;

export interface WrapDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  today: Today;
  streak: Streak | undefined;
  /** Local "YYYY-MM-DD" (the date line). */
  todayDate: string;
  /** The page's toast: "Moved to tomorrow." with Undo. */
  toast: ToastController;
  /** Where focus goes on close when the opener is gone (the evening prompt hides once the dialog opens). */
  fallbackFocusRef?: RefObject<HTMLElement | null>;
}

export default function WrapDialog({ open, onOpenChange, today, streak, todayDate, toast, fallbackFocusRef }: WrapDialogProps) {
  const closeRef = useRef<HTMLButtonElement>(null);
  const openerRef = useRef<Element | null>(null);
  const update = useUpdateTask();
  // Rows moved in this sitting leave at once; the today refetch then drops them for good. Undo brings one back.
  const [moved, setMoved] = useState<ReadonlySet<string>>(new Set());
  const [busy, setBusy] = useState<ReadonlySet<string>>(new Set());
  const line = streak ? streakLine(streak.count, streak.isLongest) : null;
  const left = today.leftToday.filter((t) => !moved.has(t.task_id));

  const setIn = (set: typeof setMoved, id: string, on: boolean) =>
    set((s) => {
      const next = new Set(s);
      if (on) next.add(id);
      else next.delete(id);
      return next;
    });

  const fail = (error: unknown) => {
    const failure = failureOf(error);
    if (isUserFacing(failure)) toast.failure(failure);
  };

  const undo = (task: TodayLeft) => {
    void update
      .mutateAsync({ taskId: task.task_id, body: { due_date: task.due_date } })
      .then(() => setIn(setMoved, task.task_id, false))
      .catch(fail);
  };

  const move = (task: TodayLeft) => {
    if (busy.has(task.task_id)) return;
    setIn(setBusy, task.task_id, true);
    setIn(setMoved, task.task_id, true);
    void update
      .mutateAsync({ taskId: task.task_id, body: { due_date: moveToTomorrow(task.due_date, browserTimeZone()) } })
      .then(() => toast.success(WRAP_COPY.moved, undefined, { label: WRAP_COPY.undo, onAction: () => undo(task) }))
      .catch((e) => {
        setIn(setMoved, task.task_id, false);
        fail(e);
      })
      .finally(() => setIn(setBusy, task.task_id, false));
  };

  return (
    <Root
      open={open}
      onOpenChange={(next) => {
        if (next) setMoved(new Set());
        onOpenChange(next);
      }}
    >
      <DialogContent
        overlayClassName={WRAP_CLASSES.overlay}
        className={WRAP_CLASSES.content}
        onOpenAutoFocus={(e) => {
          openerRef.current = document.activeElement;
          e.preventDefault();
          closeRef.current?.focus();
        }}
        onCloseAutoFocus={(e) => {
          const opener = openerRef.current;
          // The prompt's button unmounts as the dialog opens, so the opener can already be the body here.
          const gone = !opener || opener === document.body || !opener.isConnected;
          if (gone && fallbackFocusRef?.current) {
            e.preventDefault();
            fallbackFocusRef.current.focus();
          }
        }}
      >
        <p className={WRAP_CLASSES.date}>{longDateLabel(todayDate)}</p>
        <DialogTitle className={WRAP_CLASSES.title}>
          {WRAP_COPY.title.lead}
          <em className={WRAP_CLASSES.em}>{WRAP_COPY.title.em}</em>
          {WRAP_COPY.title.tail}
        </DialogTitle>
        <DialogDescription className={WRAP_CLASSES.number}>
          {today.doneCount}
          <small className={WRAP_CLASSES.numberTail}>{ofDoneToday(today.plannedCount)}</small>
        </DialogDescription>
        {(today.doneToday.length > 0 || line || left.length > 0) && (
          <div className={WRAP_CLASSES.body}>
            {today.doneToday.length > 0 && (
              <ul aria-label={WRAP_COPY.finishedLabel} className="flex flex-col">
                {today.doneToday.map((d) => (
                  <li key={d.task_id} className={WRAP_CLASSES.doneRow}>
                    <span aria-hidden="true" className={WRAP_CLASSES.check}>
                      <Check className="size-[11px]" strokeWidth={4} />
                    </span>
                    {d.title}
                  </li>
                ))}
              </ul>
            )}
            {line && (
              <p className={WRAP_CLASSES.streak}>
                <Flame aria-hidden="true" className="size-5 shrink-0" strokeWidth={2} />
                {line}
              </p>
            )}
            {left.length > 0 && (
              <ul className="flex flex-col gap-2.5">
                {left.map((t, i) => (
                  <li key={t.task_id} className={WRAP_CLASSES.left}>
                    <span className="min-w-0">
                      {i === 0 ? <b>{WRAP_COPY.leftLabel}</b> : null}
                      {i === 0 ? " " : null}
                      {t.title}
                    </span>
                    {t.recurring ? null : (
                      <button
                        type="button"
                        className={WRAP_CLASSES.move}
                        disabled={busy.has(t.task_id)}
                        aria-label={`${WRAP_COPY.move}: ${t.title}`}
                        onClick={() => move(t)}
                      >
                        {WRAP_COPY.move}
                      </button>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}
        <button ref={closeRef} type="button" className={WRAP_CLASSES.close} onClick={() => onOpenChange(false)}>
          {WRAP_COPY.close}
        </button>
      </DialogContent>
    </Root>
  );
}
