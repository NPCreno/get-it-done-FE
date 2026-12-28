"use client";
import { useRef, useState, type ReactElement } from "react";
import { Button } from "@/app/components/ui/button";
import type { ITask } from "@/app/interface/ITask";
import { pinnedCountText, pinnedView, starKeyOf } from "@/lib/stars";
import { useStarSlide } from "./useStarSlide";

/** The 8 px between the pinned rows and the rest (no label). */
export function PinGap({ className = "h-2 border-t border-border bg-surface-sunken" }: { className?: string }) {
  return <li aria-hidden="true" className={className} />;
}

/** "9 starred · Show all", when more rows are pinned than fit. */
export function PinnedCount({ total, toggle, expanded, onToggle, className }: { total: number; toggle: string; expanded: boolean; onToggle: () => void; className?: string }) {
  return (
    <li className={className ?? "flex min-h-11 items-center gap-2 border-t border-border pl-4 text-sm leading-5 text-secondary"}>
      {pinnedCountText(total)}
      <Button variant="text" aria-expanded={expanded} onClick={onToggle}>
        {toggle}
      </Button>
    </li>
  );
}

/**
 * FEAT-22: a task list with its starred rows on top. `tasks` come in the list's own sort, which holds inside both
 * blocks. `row` draws one `<li key data-task-id>`. `showAll` (the Starred tab) never folds the pinned rows.
 */
export function PinnedList<T extends ITask>({
  tasks,
  row,
  className,
  gapClassName,
  countClassName,
  showAll = false,
}: {
  tasks: readonly T[];
  row: (task: T) => ReactElement;
  className?: string;
  gapClassName?: string;
  countClassName?: string;
  showAll?: boolean;
}) {
  const ref = useRef<HTMLUListElement>(null);
  const [expanded, setExpanded] = useState(false);
  const view = pinnedView(tasks, expanded, showAll ? Infinity : undefined);
  useStarSlide(ref, starKeyOf(tasks));
  // One array: a row keeps its key, so it is moved (not drawn again) as it crosses the gap.
  const items: ReactElement[] = view.starred.map(row);
  if (view.toggle)
    items.push(
      <PinnedCount key="pinned-count" total={view.total} toggle={view.toggle} expanded={expanded} onToggle={() => setExpanded((e) => !e)} className={countClassName} />
    );
  if (view.starred.length > 0 && view.rest.length > 0) items.push(<PinGap key="pin-gap" className={gapClassName} />);
  items.push(...view.rest.map(row));
  return (
    <ul ref={ref} className={className}>
      {items}
    </ul>
  );
}
