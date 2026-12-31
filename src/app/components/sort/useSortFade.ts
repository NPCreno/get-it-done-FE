"use client";
import { useLayoutEffect, useRef, type RefObject } from "react";
import type { ListSort } from "@/app/contracts/responses";
import { SORT_MOTION } from "@/lib/taskSort";

/** FEAT-23: picking another sort fades the list in its new order. A drag (which turns it to Manual) doesn't. */
export function useSortFade(ref: RefObject<HTMLElement | null>, sort: Pick<ListSort, "field" | "dir">): void {
  const key = sort.field === "manual" ? "manual" : `${sort.field}:${sort.dir}`;
  const seen = useRef(key);
  useLayoutEffect(() => {
    if (seen.current === key) return;
    seen.current = key;
    if (key !== "manual") ref.current?.animate?.([{ opacity: 0.35 }, { opacity: 1 }], { duration: SORT_MOTION.fadeMs, easing: "ease-out" });
  }, [ref, key]);
}
