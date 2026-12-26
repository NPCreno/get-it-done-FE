/**
 * The done moment's pure parts: timings, copy and the title classes. Kept apart from the component so tests
 * run in node.
 *
 * UX-09, designer direction C "Ripple" (detailed, Dec 22), replacing board 02's dot burst. 360 ms in all:
 * 1 · 0 to 150 ms. The ring sweeps round in the done colour (ease-in-out); the grey ring dims to half.
 * 2 · 150 to 220 ms. The fill scales 0 to 1 (ease-out).
 * 3 · 200 to 340 ms. The tick draws (ease-out).
 * 4 · 210 to 360 ms. A ripple ring grows 1 to 1.9 and fades from .7 (ease-out).
 * Unchecking: the ring sweeps back in 150 ms (ease-in), fill and tick fade in 100 ms; no ripple.
 * A tap while it plays is ignored. Reduced motion: a 100 ms crossfade, no sweep, ripple or scale.
 */
export const DONE_TIMING = {
  sweepMs: 150,
  fillDelayMs: 150,
  fillMs: 70,
  tickDelayMs: 200,
  tickMs: 140,
  rippleDelayMs: 210,
  rippleMs: 150,
  /** The whole check; taps are ignored until it ends. */
  checkMs: 360,
  /** Unchecking: the ring sweeps back. */
  uncheckMs: 150,
  /** Unchecking: fill and tick fade. */
  uncheckFadeMs: 100,
  /** Reduced motion: a crossfade. */
  reducedFadeMs: 100,
  /** Pressed scale (0.9) while the pointer is down. */
  pressMs: 80,
  /** Hover: ring to the done colour with a soft fill. */
  hoverMs: 120,
  /** The title's fade and strike (board 01 `duration-base`). */
  strikeMs: 200,
} as const;

/** The check's geometry in its 44 px box (C spec): ring radius 15, stroke 2.5; the ripple grows to 1.9×. */
export const CHECK_GEOMETRY = {
  box: 44,
  r: 15,
  ring: 2.5,
  /** 2πr, the sweep's dash length. */
  circumference: 2 * Math.PI * 15,
  rippleScale: 1.9,
  tick: "M15.2 22.3 L20.5 27.4 L29.5 17.2",
} as const;

export type CheckPhase = "idle" | "checking" | "unchecking";

/**
 * A repeating task that isn't due today (C states): the same 30 px ring, dashed, `text-secondary` at .6,
 * on a disabled button (not focusable).
 */
export const NOT_DUE_CHECK = "size-[32.5px] rounded-full border-[2.5px] border-dashed [border-color:var(--text-secondary)] opacity-60";

/** How long a phase plays before the check takes taps again. */
export function phaseMs(phase: CheckPhase, reduced: boolean): number {
  if (phase === "idle") return 0;
  if (reduced) return DONE_TIMING.reducedFadeMs;
  return phase === "checking" ? DONE_TIMING.checkMs : DONE_TIMING.uncheckMs;
}

/** The settled toast: "Done. That's 4 today." (board 02). */
export function doneToastCopy(doneToday: number): string {
  return `Done. That's ${doneToday} today.`;
}

/** UX-09: the check is a checkbox (`aria-checked`) named "Mark <title> done" in both states (C spec). */
export function doneCheckLabel(title: string): string {
  return `Mark ${title} done`;
}

/** The task title once done: `text-secondary` with a `border-strong` strike, faded in at `duration-base`. */
export function doneTitleClasses(done: boolean): string {
  return done
    ? "text-secondary line-through decoration-border-strong transition-colors duration-base motion-reduce:duration-fast"
    : "transition-colors duration-base motion-reduce:duration-fast";
}
