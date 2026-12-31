"use client";
import { createContext, useContext } from "react";

/** FEAT-24: opens the quick add pop-up. Null where there is none (/demo), so its buttons don't show there. */
export const QuickAddContext = createContext<(() => void) | null>(null);

export function useOpenQuickAdd(): (() => void) | null {
  return useContext(QuickAddContext);
}
