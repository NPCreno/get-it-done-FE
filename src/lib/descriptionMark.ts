import { FILE_LINE } from "./fileLine";

/**
 * FEAT-30: what rows, cards and the table say about a description, without the whole reader (`richText.ts`), so the
 * lists stay light.
 */
const FENCE = /^(`{3,})[\w-]*\s*$/;
const CHECK = /^\s*(?:[-*] )?\[([ xX]?)\] /;

/** The lines, each with whether it is inside a code block; the fences are left out. */
function linesOf(text: string): { line: string; code: boolean }[] {
  const out: { line: string; code: boolean }[] = [];
  let fence = "";
  for (const line of text.split("\n")) {
    const f = FENCE.exec(line);
    if (fence ? line.trim() === fence : f) fence = fence ? "" : f![1];
    else out.push({ line, code: fence !== "" });
  }
  return out;
}

/** The checklists' ticks, or null without one. */
export function checklistCount(text: string): { done: number; total: number } | null {
  const marks = linesOf(text).flatMap(({ line, code }) => {
    const m = code ? null : CHECK.exec(line);
    return m ? [m[1]] : [];
  });
  return marks.length ? { done: marks.filter((m) => m.toLowerCase() === "x").length, total: marks.length } : null;
}

/** "Has description, checklist 1 of 3". */
export function descriptionSays(text: string): string {
  const c = checklistCount(text);
  return c ? `Has description, checklist ${c.done} of ${c.total}` : "Has description";
}

/** The first words without the marks, on one line: a hint, not the text. */
export function descriptionStart(text: string, max = 100): string {
  const words = linesOf(text.slice(0, max * 6))
    .map(({ line, code }) =>
      code
        ? line.trim()
        : line
            .replace(FILE_LINE, "")
            .replace(/^---\s*$/, "")
            .replace(CHECK, "")
            .replace(/^\s*(?:#{1,3}|[-*]|\d{1,4}[.)]|>) /, "")
            .replace(/\[([^\]]*)\]\([^)\s]*\)/g, "$1")
            .replace(/\*\*|~~|(?<!\\)[*`]/g, "")
            .replace(/\\([^\w\s])/g, "$1")
            .trim()
    )
    .filter(Boolean)
    .join(" · ")
    .replace(/\s+/g, " ");
  return words.length > max ? `${words.slice(0, max).trimEnd()}…` : words;
}

/** FEAT-31: text besides the lines that only place a file (those have a sign of their own). */
export const hasWords = (text: string) => text.split("\n").some((l) => l.trim() !== "" && !FILE_LINE.test(l));
