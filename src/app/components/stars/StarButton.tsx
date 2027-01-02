"use client";
import { useEffect, useRef } from "react";
import { STAR_MOTION, starLabel } from "@/lib/stars";
import { cn } from "@/lib/utils";

const PATH = "M12 3.5l2.6 5.3 5.9.9-4.3 4.1 1 5.8L12 16.9l-5.2 2.7 1-5.8L3.5 9.7l5.9-.9z";
const SIZE = { tab: "size-3.5", row: "size-[18px]", editor: "size-[22px]" } as const;

/** FEAT-22: the star itself. On: accent fill with an accent-text edge. Off: an outline. */
export function StarIcon({ on, size = "row" }: { on: boolean; size?: keyof typeof SIZE }) {
  return (
    <svg
      viewBox="0 0 24 24"
      aria-hidden="true"
      strokeWidth={1.8}
      strokeLinejoin="round"
      className={cn(SIZE[size], "shrink-0", on ? "fill-accent stroke-accent-text" : "fill-none stroke-current")}
    >
      <path d={PATH} />
    </svg>
  );
}

/**
 * FEAT-22: star or unstar a task. A 44 px target; the star pops for 160 ms when this press turns it on (reduced
 * motion: a 120 ms fade). The press never reaches the row under it.
 */
export function StarButton({
  taskId,
  title,
  starred,
  onToggle,
  size = "row",
  className,
  tabIndex,
}: {
  taskId: string;
  title: string;
  starred: boolean;
  onToggle: () => void;
  size?: "row" | "editor";
  className?: string;
  tabIndex?: number;
}) {
  const icon = useRef<HTMLSpanElement>(null);
  const pressed = useRef(false);
  // Only this press pops: never on load, nor when another copy of the button turns the star on.
  useEffect(() => {
    if (!starred || !pressed.current) return;
    pressed.current = false;
    const reduce = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    if (reduce) icon.current?.animate?.([{ opacity: 0.4 }, { opacity: 1 }], { duration: STAR_MOTION.reducedMs });
    else
      icon.current?.animate?.([{ transform: "scale(.8)" }, { transform: "scale(1.1)" }, { transform: "scale(1)" }], {
        duration: STAR_MOTION.popMs,
        easing: "ease-out",
      });
  }, [starred]);
  return (
    <button
      type="button"
      data-star={taskId}
      data-key="star"
      data-key-text={starred ? "Unstar" : "Star"}
      tabIndex={tabIndex}
      aria-pressed={starred}
      aria-label={starLabel(starred, title)}
      onClick={(e) => {
        e.stopPropagation();
        pressed.current = !starred;
        onToggle();
      }}
      // On a board the card drags from anywhere: a press on the star is only a press.
      onPointerDown={(e) => e.stopPropagation()}
      className={cn(
        "grid size-11 shrink-0 place-items-center rounded-field bg-transparent p-0 text-secondary hover:bg-surface-sunken",
        "transition-transform duration-fast active:scale-[.92] motion-reduce:active:scale-100",
        "focus-visible:[outline-style:solid] focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-focus-ring",
        className
      )}
    >
      <span ref={icon} className="grid place-items-center">
        <StarIcon on={starred} size={size} />
      </span>
    </button>
  );
}
