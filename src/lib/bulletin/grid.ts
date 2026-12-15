import { BULLETIN_GRID as G, WIDGET_SIZES, type Widget, type WidgetType } from "@/app/contracts/bulletin";

/**
 * FEAT-16 bulletin grid, pure (handover phase 2): 12 columns, 80 px rows, 20 px gaps, up to 40 rows. No
 * gravity: widgets stay where they are put and whitespace stays. Dropping onto a widget pushes it (and
 * whatever it then lands on) down. Every size stays inside its type's min/max.
 */
export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export const overlaps = (a: Rect, b: Rect): boolean =>
  a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

/** w and h inside the type's min and max and inside the grid. */
export function clampSize(type: WidgetType, w: number, h: number): { w: number; h: number } {
  const s = WIDGET_SIZES[type];
  return {
    w: clamp(Math.round(w), s.min[0], Math.min(s.max[0], G.cols)),
    h: clamp(Math.round(h), s.min[1], Math.min(s.max[1], G.maxRows)),
  };
}

/** The rect, sized for its type and moved inside the grid. */
export function clampRect(type: WidgetType, r: Rect): Rect {
  const { w, h } = clampSize(type, r.w, r.h);
  return { x: clamp(Math.round(r.x), 0, G.cols - w), y: clamp(Math.round(r.y), 0, G.maxRows - h), w, h };
}

/** The lowest row used (0 for an empty board). */
export const bottomRow = (items: readonly Rect[]): number => items.reduce((m, r) => Math.max(m, r.y + r.h), 0);

/**
 * Puts widget `id` at `next` (clamped to its type) and pushes every widget it lands on down, in reading order,
 * until nothing overlaps. Widgets nothing lands on keep their place. Null when something would end below row 40.
 */
export function placeWidget(items: readonly Widget[], id: string, next: Rect): Widget[] | null {
  const moving = items.find((w) => w.id === id);
  if (!moving) return null;
  const placed: Widget = { ...moving, ...clampRect(moving.type, next) };
  const fixed: Widget[] = [placed];
  const rest = items.filter((w) => w.id !== id).sort((a, b) => a.y - b.y || a.x - b.x);
  for (const w of rest) {
    const cur = { ...w };
    for (;;) {
      const hits = fixed.filter((f) => overlaps(f, cur));
      if (hits.length === 0) break;
      cur.y = Math.max(...hits.map((f) => f.y + f.h));
    }
    if (cur.y + cur.h > G.maxRows) return null;
    fixed.push(cur);
  }
  // Keep the caller's order (it is the DOM and tab order).
  const byId = new Map(fixed.map((w) => [w.id, w]));
  return items.map((w) => byId.get(w.id) as Widget);
}

/** The first free spot for a w x h widget, top to bottom then left to right; null when the board is full. */
export function freeSpot(items: readonly Rect[], w: number, h: number): { x: number; y: number } | null {
  for (let y = 0; y + h <= G.maxRows; y++)
    for (let x = 0; x + w <= G.cols; x++) {
      const r = { x, y, w, h };
      if (!items.some((i) => overlaps(i, r))) return { x, y };
    }
  return null;
}

/** Column width in px for a board `width` px wide. */
export const colWidth = (width: number): number => (width - G.gap * (G.cols - 1)) / G.cols;

/** The rect in px (left, top, width, height) on a board `width` px wide. */
export function rectToPx(r: Rect, width: number) {
  const cw = colWidth(width);
  return {
    left: r.x * (cw + G.gap),
    top: r.y * (G.rowHeight + G.gap),
    width: r.w * cw + (r.w - 1) * G.gap,
    height: r.h * G.rowHeight + (r.h - 1) * G.gap,
  };
}

/** Pixel offsets to whole cells (a drag of dx, dy px on a board `width` px wide). */
export function pxToCells(dx: number, dy: number, width: number): { dx: number; dy: number } {
  return { dx: Math.round(dx / (colWidth(width) + G.gap)), dy: Math.round(dy / (G.rowHeight + G.gap)) };
}

/** The board's height in px for `rows` rows. */
export const rowsToPx = (rows: number): number => (rows <= 0 ? 0 : rows * G.rowHeight + (rows - 1) * G.gap);

/** View mode: the page ends 2 rows below the lowest widget. Edit mode shows all 40. */
export const viewRows = (items: readonly Rect[], editing: boolean): number =>
  editing ? G.maxRows : Math.min(G.maxRows, bottomRow(items) + 2);
