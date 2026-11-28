"use client";
import * as React from "react";
import { motion, useReducedMotion } from "framer-motion";
import { cn } from "@/lib/utils";
import { BURST_DOTS, DONE_TIMING, burstDirection, doneCheckLabel } from "./doneMoment";

export interface DoneCheckProps {
  done: boolean;
  /** The task's title: the button is named "Mark done: <title>" / "Mark not done: <title>". */
  title: string;
  onToggle: () => void;
  disabled?: boolean;
  className?: string;
  /** Gallery only: draw the burst frozen mid-way (board 02 frame 3). */
  freezeBurst?: boolean;
}

/**
 * The done moment's check (board 02). A 44 px button around a 24 px circle: an outline (`border-strong`) while
 * open; on done it fills `completed` in 120 ms, the tick (`on-completed`) draws in 200 ms, and six `accent`
 * dots move 8 px out and fade from 120 to 440 ms. The burst plays only when THIS click marks it done, never on
 * load or for a task that was already done. Reduced motion: no burst, the check appears filled.
 */
export function DoneCheck({ done, title, onToggle, disabled, className, freezeBurst }: DoneCheckProps) {
  const reduce = useReducedMotion();
  // Bumped by the click that marks the task done; a new key replays the burst once.
  const [burst, setBurst] = React.useState(0);
  const animate = !reduce;
  const s = (ms: number) => ms / 1000;

  return (
    <button
      type="button"
      aria-label={doneCheckLabel(done, title)}
      aria-pressed={done}
      disabled={disabled}
      onClick={() => {
        if (!done) setBurst((n) => n + 1);
        onToggle();
      }}
      className={cn(
        "relative grid size-11 shrink-0 place-items-center rounded-full bg-transparent p-0 disabled:cursor-not-allowed disabled:opacity-45",
        "focus-visible:[outline-style:solid] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus-ring",
        className
      )}
    >
      <span
        aria-hidden="true"
        className={cn(
          "grid size-6 place-items-center rounded-full border-2 text-on-completed",
          animate ? "transition-colors duration-fast ease-in-soft" : "",
          done ? "border-completed bg-completed" : "border-border-strong bg-transparent"
        )}
      >
        {done ? (
          <svg viewBox="0 0 24 24" className="size-4" fill="none" stroke="currentColor" strokeWidth={3} strokeLinecap="round" strokeLinejoin="round">
            <motion.path
              d="M20 6 9 17l-5-5"
              initial={animate && burst > 0 ? { pathLength: 0 } : false}
              animate={{ pathLength: 1 }}
              transition={{ duration: s(DONE_TIMING.tickMs), ease: [0.2, 0.8, 0.2, 1] }}
            />
          </svg>
        ) : null}
      </span>
      {done && (freezeBurst || (animate && burst > 0)) ? (
        <span key={burst} aria-hidden="true" className="pointer-events-none absolute inset-0" data-burst="">
          {BURST_DOTS.map((dot, i) => {
            const d = burstDirection(dot);
            const back = { x: -d.x * DONE_TIMING.burstDistancePx, y: -d.y * DONE_TIMING.burstDistancePx };
            return (
              <motion.span
                key={i}
                className="absolute size-[5px] rounded-full bg-accent"
                style={dot}
                initial={freezeBurst ? false : { ...back, opacity: 1 }}
                animate={freezeBurst ? { x: 0, y: 0, opacity: 1 } : { x: 0, y: 0, opacity: 0 }}
                transition={{ delay: s(DONE_TIMING.burstDelayMs), duration: s(DONE_TIMING.burstMs), ease: [0.2, 0.8, 0.2, 1] }}
              />
            );
          })}
        </span>
      ) : null}
    </button>
  );
}
