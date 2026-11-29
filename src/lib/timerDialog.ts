/**
 * R3: "Focus on this task" opens the timer dialog, which belongs to the shell's Pomodoro mini. The project page
 * asks here; `ShellPomodoro` listens.
 */
type Listener = () => void;
const listeners = new Set<Listener>();

export function openTimerDialog(): void {
  listeners.forEach((l) => l());
}

export function onTimerDialogRequest(listener: Listener): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}
