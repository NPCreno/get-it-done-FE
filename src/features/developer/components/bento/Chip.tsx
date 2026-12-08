import type { ReactNode } from "react";
import { cx } from "./BentoGrid";

/** `outline` is for work that wasn't the user's (Stash It's API). `stack` is the big white pill on peach. */
export function Chip({ tone = "neutral", children }: { tone?: "neutral" | "peach" | "outline" | "stack" | "fact"; children: ReactNode }) {
  return <li className={`b-chip b-chip--${tone}`}>{children}</li>;
}

export function ChipList({ children, className = "", label }: { children: ReactNode; className?: string; label?: string }) {
  return (
    <ul className={cx("b-chips", className)} aria-label={label}>
      {children}
    </ul>
  );
}
