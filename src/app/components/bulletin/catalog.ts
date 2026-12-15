import { WIDGET_SIZES, type WidgetType } from "@/app/contracts/bulletin";

/** FEAT-16: what the catalog and the edit frame call each widget. */
export const WIDGET_LABELS: Record<WidgetType, { name: string; blurb: string }> = {
  taskBoard: { name: "Task board", blurb: "Today's open tasks and what you finished." },
  trend: { name: "Completion trend", blurb: "Tasks done over the last days." },
  distribution: { name: "Task distribution", blurb: "Open tasks by priority." },
  streak: { name: "Streak", blurb: "Days in a row with a finished task." },
  month: { name: "Month calendar", blurb: "Done tasks on each day of the month." },
  wins: { name: "Today's wins", blurb: "Done today, and Wrap up the day." },
  board: { name: "Board", blurb: "One project's open tasks." },
  focus: { name: "Focus", blurb: "The focus timer." },
  note: { name: "Note", blurb: "A short note to yourself." },
  text: { name: "Text", blurb: "A heading, quote or label to decorate the board." },
};

/** "Large · 6 × 4 (max 8 × 4)" style size line. */
export function sizeLabel(type: WidgetType, w: number, h: number): string {
  const s = WIDGET_SIZES[type];
  const fixed = s.min[0] === s.max[0] && s.min[1] === s.max[1];
  const area = w * h;
  const word = area >= 24 ? "Large" : area >= 12 ? "Medium" : "Small";
  return fixed ? `${word} · ${w} × ${h}` : `${word} · ${w} × ${h} (max ${s.max[0]} × ${s.max[1]})`;
}

/** Catalog order (the design's): the Today cards first, then the new ones. */
export const CATALOG_ORDER: WidgetType[] = ["taskBoard", "wins", "trend", "streak", "focus", "month", "distribution", "board", "note", "text"];
