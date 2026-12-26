/** The ripple ends at 360 ms and the strike fades in 200 ms (UX-09 done moment); then the row moves. */
export { DONE_SETTLE_MS } from "@/app/components/projects/projectPage";

/**
 * UX-09: Today's open and done rows. A task just ticked stays open while it is held (`holdOpen`), so its check
 * plays the ripple before the row moves to "Completed today". Order is kept as given.
 */
export function splitOpenDone<T extends { task_id: string; status: string }>(
  tasks: readonly T[],
  holdOpen: ReadonlySet<string> = new Set()
): { open: T[]; done: T[] } {
  const isOpen = (t: T) => t.status !== "Complete" || holdOpen.has(t.task_id);
  return { open: tasks.filter(isOpen), done: tasks.filter((t) => !isOpen(t)) };
}
