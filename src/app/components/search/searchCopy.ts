/** FEAT-20 global search copy. */
export const SEARCH_COPY = {
  open: "Search",
  button: "Search",
  title: "Search Get It Done",
  description: "Find tasks, projects and pages. Use the arrow keys to move and Enter to open.",
  placeholder: "Search tasks, projects and pages",
  results: "Search results",
  idle: "Type at least 2 letters to search your tasks and projects, or jump to a page.",
  searching: "Searching…",
  failed: "Search isn't working right now. Try again in a moment.",
  empty: (q: string) => `Nothing matches "${q}".`,
  count: (n: number) => (n === 1 ? "1 result" : `${n} results`),
} as const;
