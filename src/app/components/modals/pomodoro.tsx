"use client";
import { useRef } from "react";
import { useFormState } from "@/app/context/FormProvider";
import { Dialog } from "@/app/components/shadcn/dialog";
import { pomodoroStyleOf } from "@/lib/pomodoroStyle";
import { ConfirmDialog } from "@/app/components/ui/overlay";
import DialTimer from "../pomodoro/DialTimer";
import TicketTimer from "../pomodoro/TicketTimer";
import HorizonTimer from "../pomodoro/HorizonTimer";
import { usePomodoroController } from "../pomodoro/usePomodoroController";

interface PomodoroModalProps {
  onClose: () => void;
}

const FACES = { dial: DialTimer, ticket: TicketTimer, horizon: HorizonTimer } as const;

const titleCase = (type: string) => type.replace(/^\w/, (c) => c.toUpperCase());

/**
 * The Pomodoro timer dialog. FEAT-10: the behaviour lives in `usePomodoroController`; the face is
 * the user's style from `pomodoroStyleOf(userData)` (the dial when none is set, and always in
 * `/demo`). The style is read from context, never from `useProfile` (this is shared with `/demo`).
 */
export default function PomodoroModal({ onClose }: PomodoroModalProps) {
  const { userData } = useFormState();
  const ctl = usePomodoroController();
  const Face = FACES[pomodoroStyleOf(userData)];
  const pending = ctl.confirm.pending;
  // Keeps the confirm's words while it fades out after Cancel or Switch.
  const shown = useRef(pending);
  if (pending) shown.current = pending;
  const asked = shown.current ? titleCase(shown.current) : "";

  return (
    <>
      {/* ARCH-03: the kit confirm (its own layer above the timer), not a one-off modal. */}
      <ConfirmDialog
        open={pending !== null}
        onOpenChange={(open) => { if (!open) ctl.confirm.cancel(); }}
        title={`Switch to ${asked}?`}
        body={`Switching to ${asked} mode will reset the timer.`}
        cancelLabel="Cancel"
        confirmLabel="Switch"
        onConfirm={ctl.confirm.accept}
        destructive={false}
      />
      <Dialog open onOpenChange={(open) => { if (!open) onClose(); }}>
        <Face ctl={ctl} />
      </Dialog>
    </>
  );
}
