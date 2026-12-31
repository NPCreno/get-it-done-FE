/**
 * FEAT-24: the new task's row glows once (600 ms) when the refreshed list shows it. Rows are found by their
 * `data-task-id` (Today, the project page, the boards). Nothing happens with reduced motion, or if it isn't listed here.
 */
export function glowWhenListed(taskId: string | null): void {
  if (!taskId || window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return;
  const until = Date.now() + 8_000;
  const timer = setInterval(() => {
    const rows = document.querySelectorAll<HTMLElement>(`[data-task-id="${CSS.escape(taskId)}"]`);
    if (!rows.length && Date.now() < until) return;
    clearInterval(timer);
    rows.forEach((row) => {
      const color = getComputedStyle(row).getPropertyValue("--accent-subtle").trim();
      if (color) row.animate?.([{ backgroundColor: color }, { backgroundColor: color, offset: 0.5 }, { backgroundColor: "transparent" }], { duration: 600, easing: "ease-out" });
    });
  }, 100);
}
