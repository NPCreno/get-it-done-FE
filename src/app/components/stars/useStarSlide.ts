"use client";
import { useLayoutEffect, useRef, type RefObject } from "react";
import { STAR_MOTION } from "@/lib/stars";
import { starFocus } from "./useTaskStar";

/**
 * FEAT-22: when the pinned rows change (`starKey`), each row (`data-task-id`) slides from its old place to the new
 * one in 220 ms; any other change of the list doesn't move them. Reduced motion: the moved rows fade for 120 ms.
 * It also gives the focus back to the control that had it, which the row's move takes away.
 */
export function useStarSlide(ref: RefObject<HTMLElement | null>, starKey: string): void {
  const places = useRef(new Map<string, number>());
  const seenKey = useRef(starKey);
  useLayoutEffect(() => {
    const list = ref.current;
    if (!list) {
      places.current = new Map();
      seenKey.current = starKey;
      return;
    }
    const next = new Map<string, number>();
    const rows = Array.from(list.children) as HTMLElement[];
    for (const row of rows) if (row.dataset.taskId) next.set(row.dataset.taskId, row.offsetTop);
    if (seenKey.current !== starKey) {
      const reduce = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
      for (const row of rows) {
        const id = row.dataset.taskId;
        const before = id ? places.current.get(id) : undefined;
        const now = id ? next.get(id) : undefined;
        if (before === undefined || now === undefined || before === now) continue;
        if (reduce) row.animate?.([{ opacity: 0.4 }, { opacity: 1 }], { duration: STAR_MOTION.reducedMs });
        else
          row.animate?.([{ transform: `translateY(${before - now}px)` }, { transform: "translateY(0)" }], {
            duration: STAR_MOTION.slideMs,
            easing: "ease-out",
          });
      }
      const el = starFocus.el;
      if (el && document.activeElement === document.body && list.contains(el)) {
        el.focus({ preventScroll: true });
        starFocus.el = null;
      }
    }
    places.current = next;
    seenKey.current = starKey;
  });
}
