"use client";
import * as React from "react";
import { cn } from "@/lib/utils";
import { CHECK_GEOMETRY as G, doneCheckLabel, phaseMs, type CheckPhase } from "./doneMoment";

export interface DoneCheckProps {
  done: boolean;
  /** The task's title: the checkbox is named "Mark <title> done". */
  title: string;
  onToggle: () => void;
  disabled?: boolean;
  className?: string;
  /** The table moves its focus cell by cell, so the check is no tab stop there. */
  tabIndex?: number;
  /** Gallery only: draw a phase frozen (the kit page shows the sequence). */
  freezePhase?: Exclude<CheckPhase, "idle">;
}

const prefersReducedMotion = () =>
  typeof window !== "undefined" && typeof window.matchMedia === "function" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/**
 * The done check, UX-09 direction C "Ripple": a 44 px checkbox around a ring (r 15, 2.5 px, `text-secondary`).
 * Checking plays 360 ms: the ring sweeps round in the done colour, the fill scales in, the tick draws and a
 * ripple ring grows out and fades. Unchecking sweeps back in 150 ms with no ripple. A tap while either plays
 * is ignored, so a quick double tap can't toggle twice. The motion only plays for THIS click, never on load or
 * for a task that was already done. Reduced motion: a 100 ms crossfade. The CSS lives in `globals.css`
 * (`.gid-check`); colours are `--done-fill` / `--on-done-fill` per theme.
 */
export function DoneCheck({ done, title, onToggle, disabled, className, tabIndex, freezePhase }: DoneCheckProps) {
  const [phase, setPhase] = React.useState<CheckPhase>("idle");
  const timer = React.useRef<ReturnType<typeof setTimeout> | null>(null);
  React.useEffect(() => () => {
    if (timer.current) clearTimeout(timer.current);
  }, []);

  const shown = freezePhase ?? phase;
  const { box, r, ring, circumference, tick } = G;
  const c = box / 2;

  return (
    <button
      type="button"
      role="checkbox"
      aria-checked={done}
      aria-label={doneCheckLabel(title)}
      disabled={disabled}
      tabIndex={tabIndex}
      data-key="done"
      data-key-text={done ? "Mark not done" : "Mark done"}
      data-state={done ? "on" : "off"}
      data-phase={shown}
      onClick={() => {
        if (phase !== "idle") return; // a tap during the animation is ignored (no double toggle)
        const next: CheckPhase = done ? "unchecking" : "checking";
        setPhase(next);
        timer.current = setTimeout(() => setPhase("idle"), phaseMs(next, prefersReducedMotion()));
        onToggle();
      }}
      className={cn(
        "gid-check relative grid size-11 shrink-0 place-items-center rounded-full bg-transparent p-0 disabled:cursor-not-allowed disabled:opacity-45",
        "focus-visible:[outline-style:solid] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus-ring",
        className
      )}
    >
      <svg width={box} height={box} viewBox={`0 0 ${box} ${box}`} aria-hidden="true" className="overflow-visible">
        <circle className="gc-ripple" cx={c} cy={c} r={r} fill="none" strokeWidth={2} />
        <g className="gc-pop">
          <circle className="gc-ring" cx={c} cy={c} r={r} strokeWidth={ring} />
          <g className="gc-on">
            <circle
              className="gc-sweep"
              cx={c}
              cy={c}
              r={r}
              fill="none"
              strokeWidth={ring}
              strokeDasharray={circumference}
              transform={`rotate(-90 ${c} ${c})`}
            />
            <circle className="gc-fill" cx={c} cy={c} r={r} />
            <path
              className="gc-tick"
              d={tick}
              fill="none"
              strokeWidth={3}
              strokeLinecap="round"
              strokeLinejoin="round"
              pathLength={20}
              strokeDasharray={20}
            />
          </g>
        </g>
      </svg>
    </button>
  );
}
