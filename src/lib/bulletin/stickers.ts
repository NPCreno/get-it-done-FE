import { BULLETIN_GRID as G, MAX_STICKERS, STICKER_LIMITS as S, type Sticker } from "@/app/contracts/bulletin";

/** FEAT-16 stickers, pure. z > 0 is in front of the widgets, z < 0 behind; the widgets are one layer (0). */
export const BOARD_HEIGHT = G.maxRows * G.rowHeight + (G.maxRows - 1) * G.gap;

export type LayerEntry = { kind: "sticker"; sticker: Sticker } | { kind: "widgets" };

/** Front to back, with the widgets as one entry. */
export function layers(stickers: readonly Sticker[]): LayerEntry[] {
  const front = stickers.filter((s) => s.z > 0).sort((a, b) => b.z - a.z);
  const back = stickers.filter((s) => s.z < 0).sort((a, b) => b.z - a.z);
  return [
    ...front.map((sticker) => ({ kind: "sticker" as const, sticker })),
    { kind: "widgets" as const },
    ...back.map((sticker) => ({ kind: "sticker" as const, sticker })),
  ];
}

/** z values from an order (front to back): 1..n above the widgets, -1..-m below. */
function renumber(order: readonly LayerEntry[]): Sticker[] {
  const at = order.findIndex((e) => e.kind === "widgets");
  return order.flatMap((e, i) =>
    e.kind === "widgets" ? [] : [{ ...e.sticker, z: i < at ? at - i : -(i - at) }]
  );
}

/** Bring forward (+1, Ctrl+]) or send backward (-1, Ctrl+[) one layer, past a sticker or the widgets. */
export function shiftLayer(stickers: readonly Sticker[], id: string, by: 1 | -1): Sticker[] {
  const order = layers(stickers);
  const i = order.findIndex((e) => e.kind === "sticker" && e.sticker.id === id);
  const j = i - by;
  if (i < 0 || j < 0 || j >= order.length) return [...stickers];
  [order[i], order[j]] = [order[j], order[i]];
  const byId = new Map(renumber(order).map((s) => [s.id, s]));
  return stickers.map((s) => byId.get(s.id) as Sticker);
}

/** FEAT-16g: bring a sticker in front of everything (`front`) or send it behind everything (`back`). */
export function sendToEnd(stickers: readonly Sticker[], id: string, end: "front" | "back"): Sticker[] {
  const order = layers(stickers);
  const i = order.findIndex((e) => e.kind === "sticker" && e.sticker.id === id);
  if (i < 0) return [...stickers];
  const [entry] = order.splice(i, 1);
  if (end === "front") order.unshift(entry);
  else order.push(entry);
  const byId = new Map(renumber(order).map((s) => [s.id, s]));
  return stickers.map((s) => byId.get(s.id) as Sticker);
}

/** FEAT-16g: a copy of a sticker 16 px down and right, in front of everything. Null at the 10-sticker limit. */
export function duplicateSticker(stickers: readonly Sticker[], id: string, rand: () => number = Math.random): Sticker[] | null {
  const src = stickers.find((s) => s.id === id);
  if (!src || stickers.length >= MAX_STICKERS) return null;
  const top = stickers.reduce((m, s) => Math.max(m, s.z), 0);
  const ids = new Set(stickers.map((s) => s.id));
  let nid = "";
  do nid = `st-${Math.floor(rand() * 36 ** 6).toString(36)}`;
  while (ids.has(nid));
  const copy = clampSticker({ ...src, id: nid, x: src.x + 16, y: src.y + 16, z: Math.min(S.zMax, top + 1) });
  return [...stickers, copy];
}

/**
 * Size, rotation and position kept inside the limits; x is on the 1040 px design width (FEAT-16f draws it scaled).
 * FEAT-16h: a sticker may stick out up to `overhang` px past any edge of the board.
 */
export function clampSticker(s: Sticker): Sticker {
  const size = Math.round(Math.min(S.maxSize, Math.max(S.minSize, s.size)));
  let rotate = Math.round(s.rotate) % 360;
  if (rotate > S.rotateMax) rotate -= 360;
  if (rotate < -S.rotateMax) rotate += 360;
  return {
    ...s,
    size,
    rotate,
    x: Math.round(Math.min(G.width - size + S.overhang, Math.max(-S.overhang, s.x))),
    y: Math.round(Math.min(BOARD_HEIGHT - size + S.overhang, Math.max(-S.overhang, s.y))),
  };
}

/** A new sticker in front of everything, near (x, y). Null at the 10-sticker limit. */
export function addSticker(
  stickers: readonly Sticker[],
  uploadId: string,
  at: { x: number; y: number },
  rand: () => number = Math.random
): Sticker[] | null {
  if (stickers.length >= MAX_STICKERS) return null;
  const top = stickers.reduce((m, s) => Math.max(m, s.z), 0);
  const ids = new Set(stickers.map((s) => s.id));
  let id = "";
  do id = `st-${Math.floor(rand() * 36 ** 6).toString(36)}`;
  while (ids.has(id));
  const s = clampSticker({ id, uploadId, x: at.x, y: at.y, size: 96, rotate: 0, z: Math.min(S.zMax, top + 1) });
  return [...stickers, s];
}

/** The widget a sticker sits on (its centre inside the widget's px rect), for phones. */
export function stickerHost<T extends { left: number; top: number; width: number; height: number }>(
  s: Sticker,
  rects: readonly (T & { id: string })[]
): (T & { id: string }) | null {
  const cx = s.x + s.size / 2;
  const cy = s.y + s.size / 2;
  return rects.find((r) => cx >= r.left && cx <= r.left + r.width && cy >= r.top && cy <= r.top + r.height) ?? null;
}

/**
 * FEAT-16h: a sticker resized to `size` around its own centre (the corner handle), kept inside the limits.
 * `scale` is the drawn width / design width (x is on the design width, size and y are px).
 */
export function resizeSticker(s: Sticker, size: number, scale = 1): Sticker {
  const next = Math.min(S.maxSize, Math.max(S.minSize, size));
  const cx = s.x * scale + s.size / 2;
  const cy = s.y + s.size / 2;
  return clampSticker({ ...s, size: next, x: (cx - next / 2) / scale, y: cy - next / 2 });
}
