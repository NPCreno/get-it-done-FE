import {
  BULLETIN_GRID,
  MAX_WIDGETS,
  REPEATABLE_WIDGETS,
  WIDGET_SIZES,
  type Layout,
  type PhoneItem,
  type Widget,
  type WidgetType,
} from "@/app/contracts/bulletin";
import { freeSpot, overlaps } from "./grid";

/** The layout a new account sees (BE `bulletin.defaultWide`); the server answers it too, with version 0. */
export const DEFAULT_WIDE: Widget[] = [
  { id: "wins", type: "wins", x: 0, y: 0, w: 12, h: 2, config: {} },
  { id: "taskBoard", type: "taskBoard", x: 0, y: 2, w: 6, h: 4, config: {} },
  { id: "trend", type: "trend", x: 6, y: 2, w: 6, h: 2, config: {} },
  { id: "streak", type: "streak", x: 6, y: 4, w: 3, h: 4, config: {} },
  { id: "focus", type: "focus", x: 9, y: 4, w: 3, h: 2, config: {} },
  { id: "month", type: "month", x: 0, y: 6, w: 6, h: 4, config: {} },
  { id: "note", type: "note", x: 9, y: 6, w: 3, h: 2, config: { text: "" } },
  { id: "distribution", type: "distribution", x: 6, y: 8, w: 3, h: 3, config: {} },
];

export const readingOrder = (wide: readonly Widget[]): Widget[] => [...wide].sort((a, b) => a.y - b.y || a.x - b.x);

export const phoneSizeFor = (w: Pick<Widget, "w">): PhoneItem["size"] => (w.w >= 6 ? "full" : "half");

/** phone, minus unknown and repeated ids, plus missing ones in reading order (as the server does). */
export function completePhone(wide: readonly Widget[], phone: readonly PhoneItem[]): PhoneItem[] {
  const ids = new Set(wide.map((w) => w.id));
  const seen = new Set<string>();
  const out: PhoneItem[] = [];
  for (const p of phone) {
    if (!ids.has(p.id) || seen.has(p.id)) continue;
    seen.add(p.id);
    out.push(p);
  }
  for (const w of readingOrder(wide)) if (!seen.has(w.id)) out.push({ id: w.id, size: phoneSizeFor(w), hidden: false });
  return out;
}

export function defaultLayout(version = 0): Layout {
  const wide = DEFAULT_WIDE.map((w) => ({ ...w, config: { ...w.config } }));
  return { wide, phone: completePhone(wide, []), background: null, stickers: [], version };
}

/** Resets the widgets and the phone order; background and stickers stay. */
export const resetWidgets = (l: Layout): Layout => {
  const d = defaultLayout(l.version);
  return { ...l, wide: d.wide, phone: d.phone };
};

/** A new unique widget id: the type plus a short random part. */
export function newWidgetId(type: WidgetType, taken: ReadonlySet<string>, rand: () => number = Math.random): string {
  for (;;) {
    const id = `${type}-${Math.floor(rand() * 36 ** 6).toString(36)}`;
    if (!taken.has(id)) return id;
  }
}

/** Whether another widget of `type` (for a board: of that project) can be added. */
export function canAdd(wide: readonly Widget[], type: WidgetType, projectId?: string): boolean {
  if (wide.length >= MAX_WIDGETS) return false;
  if (type === "board") return !wide.some((w) => w.type === "board" && w.config.projectId === projectId);
  if (REPEATABLE_WIDGETS.includes(type)) return true;
  return !wide.some((w) => w.type === type);
}

/** Adds a widget at its default size in the first free spot (appended to the phone order). Null when full. */
export function addWidget(l: Layout, type: WidgetType, config: Widget["config"] = {}, rand?: () => number): Layout | null {
  if (!canAdd(l.wide, type, config.projectId)) return null;
  const [w, h] = WIDGET_SIZES[type].default;
  const spot = freeSpot(l.wide, w, h);
  if (!spot) return null;
  const id = newWidgetId(type, new Set(l.wide.map((x) => x.id)), rand);
  const widget: Widget = { id, type, ...spot, w, h, config: initialConfig(type, config) };
  const wide = [...l.wide, widget];
  return { ...l, wide, phone: [...l.phone, { id, size: phoneSizeFor(widget), hidden: false }] };
}

/** FEAT-16g: a text widget starts empty, as a centred heading in the theme's ink. */
export const TEXT_DEFAULTS = { text: "", style: "heading", align: "center", color: "ink", card: false } as const;

function initialConfig(type: WidgetType, config: Widget["config"]): Widget["config"] {
  if (type === "note") return { text: "", ...config };
  if (type === "text") return { ...TEXT_DEFAULTS, ...config };
  return config;
}

export function removeWidget(l: Layout, id: string): Layout {
  return { ...l, wide: l.wide.filter((w) => w.id !== id), phone: l.phone.filter((p) => p.id !== id) };
}

/** The first rule the wide layout breaks, or null (the server checks the same). */
export function wideProblem(wide: readonly Widget[]): string | null {
  const ids = new Set<string>();
  for (const w of wide) {
    if (ids.has(w.id)) return "duplicate";
    ids.add(w.id);
    const s = WIDGET_SIZES[w.type];
    if (w.w < s.min[0] || w.h < s.min[1] || w.w > s.max[0] || w.h > s.max[1]) return "size";
    if (w.x < 0 || w.y < 0 || w.x + w.w > 12 || w.y + w.h > 40) return "bounds";
  }
  for (let i = 0; i < wide.length; i++)
    for (let j = i + 1; j < wide.length; j++) if (overlaps(wide[i], wide[j])) return "overlap";
  return null;
}

/**
 * FEAT-16g (as the server's GET): fits widgets saved under older size rules to today's. Each one, in reading order,
 * is clamped to its type's min/max and into the grid, then moved down until it overlaps nothing placed before it;
 * a repeated id, a second single widget or one with no room drops out. A layout that fits comes back as it was.
 */
export function repairWide(wide: readonly Widget[]): Widget[] {
  const placedFor = new Map<Widget, Widget>();
  const out: Widget[] = [];
  const ids = new Set<string>();
  const singles = new Set<string>();
  const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
  for (const w of readingOrder(wide)) {
    if (ids.has(w.id)) continue;
    const single = !REPEATABLE_WIDGETS.includes(w.type);
    if (single && singles.has(w.type)) continue;
    const s = WIDGET_SIZES[w.type];
    const ww = clamp(w.w, s.min[0], s.max[0]);
    const hh = clamp(w.h, s.min[1], s.max[1]);
    const x = clamp(w.x, 0, BULLETIN_GRID.cols - ww);
    let placed: Widget | null = null;
    for (let y = clamp(w.y, 0, BULLETIN_GRID.maxRows - hh); y + hh <= BULLETIN_GRID.maxRows; y++) {
      const c = { ...w, x, y, w: ww, h: hh };
      if (!out.some((o) => overlaps(o, c))) {
        placed = c;
        break;
      }
    }
    if (!placed) continue;
    out.push(placed);
    placedFor.set(w, placed);
    ids.add(w.id);
    if (single) singles.add(w.type);
  }
  return wide.filter((w) => placedFor.has(w)).map((w) => placedFor.get(w)!);
}

/** Moves a phone item up (-1) or down (+1) in the order. */
export function movePhone(phone: readonly PhoneItem[], id: string, by: -1 | 1): PhoneItem[] {
  const i = phone.findIndex((p) => p.id === id);
  const j = i + by;
  if (i < 0 || j < 0 || j >= phone.length) return [...phone];
  const next = [...phone];
  [next[i], next[j]] = [next[j], next[i]];
  return next;
}
