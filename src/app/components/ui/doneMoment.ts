/**
 * R1 the done moment (board 02 "The done moment"), its pure parts: timings, the burst geometry, copy and the
 * title classes. Kept apart from the component so tests run in node.
 *
 * 1 · Open. Outline check, 44 px hit area.
 * 2 · 0 to 120 ms. Check fills, tick draws in 200 ms.
 * 3 · 120 to 440 ms. Six amber dots move 8 px out and fade. Skipped with reduced motion.
 * 4 · Settled. Title fades to secondary with a strike. Daily total ticks up. Undo for 5 s.
 */
export const DONE_TIMING = {
  /** The check fills (board 01 `duration-fast`). */
  fillMs: 120,
  /** The tick draws. */
  tickMs: 200,
  /** The burst starts when the fill ends… */
  burstDelayMs: 120,
  /** …and ends at 440 ms. */
  burstMs: 320,
  /** How far each dot moves out. */
  burstDistancePx: 8,
  /** The title's fade and strike (board 01 `duration-base`). */
  strikeMs: 200,
  /** Reduced motion: every change is a 120 ms opacity fade (board 01). */
  reducedFadeMs: 120,
} as const;

/** The six dots' resting places inside the 44 px button (board 02, frame 3), as CSS offsets in px. */
export const BURST_DOTS: { top?: number; bottom?: number; left?: number; right?: number }[] = [
  { top: 4, left: 20 },
  { top: 11, right: 3 },
  { bottom: 9, right: 3 },
  { bottom: 3, left: 20 },
  { bottom: 9, left: 3 },
  { top: 11, left: 3 },
];

const BOX = 44;
const DOT = 5;

/** The unit vector from the button's centre to a dot's centre: the direction the dot travels. */
export function burstDirection(dot: (typeof BURST_DOTS)[number]): { x: number; y: number } {
  const cx = dot.left !== undefined ? dot.left + DOT / 2 : BOX - (dot.right ?? 0) - DOT / 2;
  const cy = dot.top !== undefined ? dot.top + DOT / 2 : BOX - (dot.bottom ?? 0) - DOT / 2;
  const dx = cx - BOX / 2;
  const dy = cy - BOX / 2;
  const len = Math.hypot(dx, dy) || 1;
  return { x: dx / len, y: dy / len };
}

/** The settled toast: "Done. That's 4 today." (board 02). */
export function doneToastCopy(doneToday: number): string {
  return `Done. That's ${doneToday} today.`;
}

/** The check's accessible name (board 02: "Mark done: …" / "Mark not done: …"). */
export function doneCheckLabel(done: boolean, title: string): string {
  return `${done ? "Mark not done" : "Mark done"}: ${title}`;
}

/** The task title once done: `text-secondary` with a `border-strong` strike, faded in at `duration-base`. */
export function doneTitleClasses(done: boolean): string {
  return done
    ? "text-secondary line-through decoration-border-strong transition-colors duration-base motion-reduce:duration-fast"
    : "transition-colors duration-base motion-reduce:duration-fast";
}
