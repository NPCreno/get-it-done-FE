/**
 * Board 21's sample data for the hero preview (fixed: the board draws exactly these). Its own file because the
 * task titles carry "#0418" and "#212", which the RD-2 hex gate would read as colours (exempt in rd2Tokens.test.ts).
 */
export const WINS_SAMPLE = {
  label: "The dashboard's Today's wins card, with sample data",
  greeting: { before: "Good evening, Sam. You got ", em: "4 things", after: " done today." },
  done: 4,
  planned: 6,
  streak: { strong: "New: 10-day streak.", rest: " Your longest yet." },
  chips: ["Send invoice #0418", "Reply to Marta", "Review PR #212", "Book the van"],
  caption: "Sample data.",
} as const;
