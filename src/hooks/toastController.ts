import { describeFailure, isUserFacing } from "@/lib/apiClient";
import type { ApiFailure } from "@/lib/apiClient";

/** The icon and live-region politeness of a toast (board 02: a green tick for success, a red alert icon for errors). */
export type ToastTone = "success" | "error" | "warning";

export interface ToastAction {
  /** "Undo" or "Retry" on board 02. */
  label: string;
  onAction: () => void;
}

export interface ToastContent {
  title: string;
  /** A second, quieter line. Optional: board 02's toasts are one sentence. */
  description?: string;
  tone: ToastTone;
  action?: ToastAction;
  /** FEAT-28: a second one, after `action` ("Try again", then "Undo" for what was saved). */
  second?: ToastAction;
}

/** `id` changes on every show, so a new toast remounts and its action belongs to it only. */
export interface ToastState {
  toast: ToastContent | null;
  exiting: boolean;
  id: number;
  /** True while the pointer is over the toast (or it has focus): the timer is stopped. */
  paused: boolean;
}

export interface ToastOptions {
  /** How long the toast stays before the exit animation starts. Board 02: 5 s. */
  displayMs?: number;
  exitMs?: number;
}

/** Board 02: "5s, pause on hover". */
export const TOAST_DISPLAY_MS = 5_000;
export const TOAST_EXIT_MS = 200;

/**
 * Framework-independent toast state with ONE timer pair. It is not pure: it owns timers and
 * subscriptions. A page creates one instance (see `useToastController`) and passes that same
 * instance to the `<ToastHost>` and to every handler that reports a result.
 */
export function createToastController({ displayMs = TOAST_DISPLAY_MS, exitMs = TOAST_EXIT_MS }: ToastOptions = {}) {
  let state: ToastState = { toast: null, exiting: false, id: 0, paused: false };
  let displayTimer: ReturnType<typeof setTimeout> | undefined;
  let exitTimer: ReturnType<typeof setTimeout> | undefined;
  /** When the display timer was (re)started and how long it had left then: lets pause() keep the rest. */
  let startedAt = 0;
  let remaining = 0;
  const listeners = new Set<() => void>();

  const set = (next: ToastState) => {
    state = next; // a new object only on change, so useSyncExternalStore sees a stable snapshot
    listeners.forEach((l) => l());
  };
  const clearTimers = () => {
    clearTimeout(displayTimer);
    clearTimeout(exitTimer);
    displayTimer = undefined;
    exitTimer = undefined;
  };
  const startDisplay = (ms: number) => {
    clearTimeout(displayTimer);
    remaining = ms;
    startedAt = Date.now();
    displayTimer = setTimeout(startExit, ms);
  };
  const startExit = () => {
    clearTimeout(displayTimer);
    displayTimer = undefined;
    if (state.toast === null) return;
    if (!state.exiting) set({ ...state, exiting: true, paused: false });
    clearTimeout(exitTimer);
    exitTimer = setTimeout(() => {
      exitTimer = undefined;
      set({ ...state, toast: null, exiting: false, paused: false });
    }, exitMs);
  };

  const controller = {
    // Bound arrow functions keep one identity across renders (required by useSyncExternalStore).
    subscribe: (listener: () => void) => {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    getSnapshot: (): ToastState => state,
    listenerCount: () => listeners.size,

    /** Shows a toast. It cancels the previous toast's timers, so the new one gets its full time. */
    show(content: ToastContent, opts: { displayMs?: number } = {}) {
      clearTimers();
      set({ toast: content, exiting: false, id: state.id + 1, paused: false });
      startDisplay(opts.displayMs ?? displayMs);
    },
    /** Same exit as the toast's own close button. */
    close() {
      startExit();
    },
    /** Pointer over the toast (or focus inside it): the timer stops and keeps the time left. */
    pause() {
      if (state.toast === null || state.exiting || state.paused) return;
      clearTimeout(displayTimer);
      displayTimer = undefined;
      remaining = Math.max(0, remaining - (Date.now() - startedAt));
      set({ ...state, paused: true });
    },
    /** Pointer left: the timer runs on with the time that was left. */
    resume() {
      if (state.toast === null || state.exiting || !state.paused) return;
      set({ ...state, paused: false });
      startDisplay(remaining);
    },
    /** Runs the toast's action (Undo / Retry) once, then closes it. */
    act(which: "action" | "second" = "action") {
      const action = state.toast?.[which];
      if (!action || state.exiting) return;
      startExit();
      action.onAction();
    },
    /** Clears timers and listeners (page unmount). Safe to call more than once. */
    dispose() {
      clearTimers();
      listeners.clear();
    },

    // Message shapes used across the pages.
    /** Fixed client copy only: backend text never reaches a toast (DATA-04, BUG-04). */
    success(title: string, description?: string, action?: ToastAction) {
      controller.show({ title, description, tone: "success", action });
    },
    /** A failed request. Silent for failures the user did not cause or cannot act on. */
    failure(failure: ApiFailure, action?: ToastAction) {
      if (!isUserFacing(failure)) return;
      controller.show({ ...describeFailure(failure), tone: "error", action });
    },
    /** An exception thrown inside a handler. */
    unexpected(error: unknown) {
      controller.show({
        title: "Something Went Wrong",
        description: error instanceof Error ? error.message : "An unknown error occurred",
        tone: "error",
      });
    },
    /** An error with caller-supplied copy. */
    error(title: string, description?: string, action?: ToastAction) {
      controller.show({ title, description, tone: "error", action });
    },
  };
  return controller;
}

export type ToastController = ReturnType<typeof createToastController>;
