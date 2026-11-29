"use client";
import { useEffect, useState } from "react";
import { onTimerDialogRequest } from "@/lib/timerDialog";
import PomodoroButton from "@/app/components/PomodoroButton";
import PomodoroModal from "@/app/components/modals/pomodoro";

/**
 * R1 deviation from board 07 (listed in the report): the board's shell has no place for the Pomodoro mini
 * timer, so it sits in the top bar next to the bell. It moved here from the dashboard header; it opens the
 * same timer dialog. Shared with /demo (no profile read: the style comes from `userData`).
 */
export default function ShellPomodoro() {
  const [open, setOpen] = useState(false);
  // R3: "Focus on this task" on the project page opens this dialog.
  useEffect(() => onTimerDialogRequest(() => setOpen(true)), []);
  return (
    <>
      <PomodoroButton onOpenChange={setOpen} />
      {open && <PomodoroModal onClose={() => setOpen(false)} />}
    </>
  );
}
