"use client";
import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type KeyboardEvent, type PointerEvent, type ReactNode } from "react";
import { BringToFront, Copy, GripVertical, MoreHorizontal, MoveDiagonal2, PenLine, RotateCw, SendToBack, Trash2, X } from "lucide-react";
import { WidgetSizeContext } from "@/app/components/dashboard/widgetSize";
import { BULLETIN_GRID as G, MAX_STICKERS, STICKER_LIMITS, WIDGET_SIZES, type Layout, type Sticker, type Upload, type Widget } from "@/app/contracts/bulletin";
import { placeWidget, pxToCells, rectToPx, rowsToPx, viewRows, type Rect } from "@/lib/bulletin/grid";
import { removeWidget } from "@/lib/bulletin/layout";
import { clampSticker, duplicateSticker, resizeSticker, sendToEnd, shiftLayer } from "@/lib/bulletin/stickers";
import { SOFTEN_STYLE, backgroundStyle } from "./background";
import { WIDGET_LABELS, sizeLabel } from "./catalog";
import { TextEditContext } from "./TextWidget";

const CTL =
  "grid size-11 place-items-center rounded-[var(--dash-r-ctl)] border border-solid border-th-edge bg-surface-raised text-th-ink-hd shadow-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus-ring";

type Drag = { id: string; mode: "move" | "resize"; startX: number; startY: number; from: Rect; preview: Widget[] | null; limit: string | null };
type StickerDrag = { id: string; startX: number; startY: number; from: { x: number; y: number }; moved: boolean };
type Spin = { id: string; cx: number; cy: number; a0: number; from: number };
/** FEAT-16h: the sticker's corner resize handle, around its centre (client px). */
type Grow = { id: string; cx: number; cy: number; d0: number; from: number };

/** FEAT-16f: space between the canvas edge and the widgets. */
export const BOARD_PAD = 10;
const deg = (rad: number) => (rad * 180) / Math.PI;

/** FEAT-16g (detailed A): the board's tighter radius scale; cards, controls and pills inside read these. */
const BOARD_TOKENS = {
  "--dash-r-card": "8px",
  "--dash-r-ctl": "4px",
  "--dash-heat-r": "4px",
  "--dash-pill-r": "4px",
  "--dash-shadow-card": "none",
  "--r-card": "8px",
  "--r-ctl": "4px",
  "--r-field": "4px",
  "--r-btn": "4px",
  "--r-btn-lg": "6px",
  "--r-board": "8px",
  "--r-pcard": "8px",
  "--radius": "6px",
  "--bb-chip-r": "4px",
} as CSSProperties;

/** The design's sticker selection blue. */
const PICK = "var(--bb-pick)";
const MENU_ITEM =
  "flex min-h-9 w-full items-center gap-2 rounded-[4px] px-2 text-left text-sm hover:bg-surface-sunken focus-visible:outline-2 focus-visible:outline-focus-ring";

/** "Smallest size for this widget is 6×2" when a resize asks past the widget's limits. */
function sizeLimit(w: Widget, cols: number, rows: number): string | null {
  const s = WIDGET_SIZES[w.type];
  if (cols < s.min[0] || rows < s.min[1]) return `Smallest size for this widget is ${s.min[0]}×${s.min[1]}`;
  if (cols > s.max[0] || rows > s.max[1]) return `Largest size for this widget is ${s.max[0]}×${s.max[1]}`;
  return null;
}

export interface BulletinBoardProps {
  layout: Layout;
  width: number;
  editing: boolean;
  /** The Stickers tab is open: stickers take the pointer, widgets don't. */
  stickerMode: boolean;
  hideStickers: boolean;
  uploads: readonly Upload[] | undefined;
  renderWidget: (w: Widget) => ReactNode;
  onChange: (next: Layout) => void;
  selectedSticker: string | null;
  onSelectSticker: (id: string | null) => void;
  announce: (message: string) => void;
}

/**
 * FEAT-16 the wide bulletin board (900 px and up): widgets on the 12-column grid, the background behind them and
 * stickers in front of or behind them. In edit mode each widget has a move handle and a resize corner (pointer
 * or arrow keys; a move pushes what it lands on down) and a remove button.
 */
export default function BulletinBoard(p: BulletinBoardProps) {
  const { layout, editing } = p;
  // FEAT-16f: the canvas fills the column; widgets sit BOARD_PAD in from its edge.
  const width = Math.max(0, p.width - 2 * BOARD_PAD);
  // Sticker x is kept on the 1040 px design width so it stays over the same columns; y and size are px
  // (rows are a fixed 80 px, so a sticker stays over the same widget at any width).
  const scale = width / G.width;
  const [drag, setDrag] = useState<Drag | null>(null);
  const [sDrag, setSDrag] = useState<StickerDrag | null>(null);
  const [spin, setSpin] = useState<Spin | null>(null);
  const [grow, setGrow] = useState<Grow | null>(null);
  const [textEdit, setTextEdit] = useState<string | null>(null);
  const [hover, setHover] = useState<string | null>(null);
  const [menu, setMenu] = useState<string | null>(null);
  const hoverOff = useRef<ReturnType<typeof setTimeout> | null>(null);
  const boardRef = useRef<HTMLDivElement>(null);
  const [minHeight, setMinHeight] = useState(0);

  // The canvas reaches at least the bottom of the window.
  useLayoutEffect(() => {
    const el = boardRef.current;
    if (!el) return;
    const fit = () => {
      const scroller = el.closest(".overflow-y-auto");
      const top = el.getBoundingClientRect().top + (scroller?.scrollTop ?? 0);
      setMinHeight(Math.max(0, Math.floor(window.innerHeight - top - 48)));
    };
    fit();
    window.addEventListener("resize", fit);
    return () => window.removeEventListener("resize", fit);
  }, []);
  useEffect(() => () => {
    if (hoverOff.current) clearTimeout(hoverOff.current);
  }, []);
  // Typing in a Text widget ends with the edit (or on the Stickers tab).
  useEffect(() => {
    if (!editing || p.stickerMode) setTextEdit(null);
  }, [editing, p.stickerMode]);

  const wide = drag?.preview ?? layout.wide;
  const stickers = layout.stickers;
  const rows = viewRows(wide, editing);
  const stickerBottom = p.hideStickers ? 0 : stickers.reduce((m, s) => Math.max(m, s.y + s.size), 0);
  const inner = Math.max(rowsToPx(Math.max(rows, 1)), editing ? 0 : stickerBottom);
  const height = Math.max(inner + 2 * BOARD_PAD, minHeight);
  const bg = backgroundStyle(layout.background, p.uploads);

  const commit = (next: Widget[] | null, message: string) => {
    if (!next) {
      p.announce("No room there: the board ends at row 40.");
      return;
    }
    p.onChange({ ...layout, wide: next });
    p.announce(message);
  };

  const describe = (w: Widget) => `${WIDGET_LABELS[w.type].name}, column ${w.x + 1}, row ${w.y + 1}, ${w.w} by ${w.h}`;

  // ---- widget pointer drag
  const startDrag = (e: PointerEvent, w: Widget, mode: Drag["mode"]) => {
    if (e.button !== 0) return;
    e.preventDefault();
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    setDrag({ id: w.id, mode, startX: e.clientX, startY: e.clientY, from: { x: w.x, y: w.y, w: w.w, h: w.h }, preview: null, limit: null });
  };
  const moveDrag = (e: PointerEvent) => {
    if (!drag) return;
    const d = pxToCells(e.clientX - drag.startX, e.clientY - drag.startY, width);
    const r = drag.mode === "move" ? { ...drag.from, x: drag.from.x + d.dx, y: drag.from.y + d.dy } : { ...drag.from, w: drag.from.w + d.dx, h: drag.from.h + d.dy };
    const w = layout.wide.find((x) => x.id === drag.id);
    const limit = drag.mode === "resize" && w ? sizeLimit(w, r.w, r.h) : null;
    setDrag({ ...drag, preview: placeWidget(layout.wide, drag.id, r) ?? drag.preview, limit });
  };
  const endDrag = () => {
    if (!drag) return;
    const w = drag.preview?.find((x) => x.id === drag.id);
    if (drag.preview && w) commit(drag.preview, `Placed ${describe(w)}.`);
    setDrag(null);
  };

  // ---- widget keyboard
  const onHandleKey = (e: KeyboardEvent, w: Widget, mode: Drag["mode"]) => {
    const step: Record<string, [number, number]> = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };
    const s = step[e.key];
    if (!s) return;
    e.preventDefault();
    const r = mode === "move" ? { x: w.x + s[0], y: w.y + s[1], w: w.w, h: w.h } : { x: w.x, y: w.y, w: w.w + s[0], h: w.h + s[1] };
    const next = placeWidget(layout.wide, w.id, r);
    const moved = next?.find((x) => x.id === w.id);
    if (moved && moved.x === w.x && moved.y === w.y && moved.w === w.w && moved.h === w.h) {
      p.announce(mode === "move" ? "Can't move further that way." : `${WIDGET_LABELS[w.type].name} is at its size limit.`);
      return;
    }
    if (moved) commit(next, describe(moved));
    else commit(null, "");
  };

  // ---- stickers
  const setSticker = (s: Sticker) => p.onChange({ ...layout, stickers: stickers.map((x) => (x.id === s.id ? clampSticker(s) : x)) });
  const startSDrag = (e: PointerEvent, s: Sticker) => {
    if (!editing || !p.stickerMode || e.button !== 0) return;
    e.preventDefault();
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    p.onSelectSticker(s.id);
    setSDrag({ id: s.id, startX: e.clientX, startY: e.clientY, from: { x: s.x, y: s.y }, moved: false });
  };
  const moveSDrag = (e: PointerEvent) => {
    if (!sDrag) return;
    const s = stickers.find((x) => x.id === sDrag.id);
    if (!s) return;
    setSticker({ ...s, x: sDrag.from.x + (e.clientX - sDrag.startX) / scale, y: sDrag.from.y + (e.clientY - sDrag.startY) });
    if (!sDrag.moved) setSDrag({ ...sDrag, moved: true });
  };
  const onStickerKey = (e: KeyboardEvent, s: Sticker) => {
    if (!editing || !p.stickerMode) return;
    const step: Record<string, [number, number]> = { ArrowLeft: [-10, 0], ArrowRight: [10, 0], ArrowUp: [0, -10], ArrowDown: [0, 10] };
    if (step[e.key]) {
      e.preventDefault();
      setSticker({ ...s, x: s.x + step[e.key][0] / scale, y: s.y + step[e.key][1] });
    } else if (e.key === "r" || e.key === "R") {
      e.preventDefault();
      const next = clampSticker({ ...s, rotate: s.rotate + (e.shiftKey ? -15 : 15) });
      setSticker(next);
      p.announce(`Rotated to ${next.rotate} degrees.`);
    } else if (e.key === "+" || e.key === "=" || e.key === "-") {
      e.preventDefault();
      resizeBy(s, e.key === "-" ? -8 : 8);
    } else if (e.key === "]" || e.key === "[") {
      e.preventDefault();
      p.onChange({ ...layout, stickers: shiftLayer(stickers, s.id, e.key === "]" ? 1 : -1) });
      p.announce(e.key === "]" ? "Brought forward." : "Sent backward.");
    } else if (e.key === "Delete" || e.key === "Backspace") {
      e.preventDefault();
      p.onChange({ ...layout, stickers: stickers.filter((x) => x.id !== s.id) });
      p.onSelectSticker(null);
      p.announce("Sticker removed.");
    }
  };

  const layer = (s: Sticker, by: 1 | -1) => {
    p.onChange({ ...layout, stickers: shiftLayer(stickers, s.id, by) });
    p.announce(by === 1 ? "Brought forward." : "Sent backward.");
  };
  const toEnd = (s: Sticker, end: "front" | "back") => {
    p.onChange({ ...layout, stickers: sendToEnd(stickers, s.id, end) });
    p.announce(end === "front" ? "Brought to front." : "Sent to back.");
    setMenu(null);
  };
  const duplicate = (s: Sticker) => {
    const next = duplicateSticker(stickers, s.id);
    setMenu(null);
    if (!next) {
      p.announce(`You can have up to ${MAX_STICKERS} stickers.`);
      return;
    }
    p.onChange({ ...layout, stickers: next });
    p.onSelectSticker(next[next.length - 1].id);
    p.announce("Sticker duplicated.");
  };
  const remove = (s: Sticker) => {
    p.onChange({ ...layout, stickers: stickers.filter((x) => x.id !== s.id) });
    p.onSelectSticker(null);
    setMenu(null);
    p.announce("Sticker removed.");
  };
  const showControls = (id: string) => {
    if (hoverOff.current) clearTimeout(hoverOff.current);
    setHover(id);
  };
  const hideControls = () => {
    if (hoverOff.current) clearTimeout(hoverOff.current);
    hoverOff.current = setTimeout(() => setHover(null), 300);
  };

  // ---- sticker rotate handle (Canva-style): drag around the centre; Shift snaps to 15 degrees.
  const startSpin = (e: PointerEvent, s: Sticker, cx: number, cy: number) => {
    if (e.button !== 0) return;
    e.preventDefault();
    e.stopPropagation();
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    const box = boardRef.current?.getBoundingClientRect();
    if (!box) return;
    const ax = box.left + BOARD_PAD + cx;
    const ay = box.top + BOARD_PAD + cy;
    p.onSelectSticker(s.id);
    setSpin({ id: s.id, cx: ax, cy: ay, a0: deg(Math.atan2(e.clientY - ay, e.clientX - ax)), from: s.rotate });
  };
  const moveSpin = (e: PointerEvent) => {
    if (!spin) return;
    const s = stickers.find((x) => x.id === spin.id);
    if (!s) return;
    let r = spin.from + deg(Math.atan2(e.clientY - spin.cy, e.clientX - spin.cx)) - spin.a0;
    if (e.shiftKey) r = Math.round(r / 15) * 15;
    setSticker({ ...s, rotate: r });
  };
  const endSpin = () => {
    if (!spin) return;
    const s = stickers.find((x) => x.id === spin.id);
    if (s) p.announce(`Rotated to ${s.rotate} degrees.`);
    setSpin(null);
  };
  const onSpinKey = (e: KeyboardEvent, s: Sticker) => {
    const by = e.key === "ArrowRight" || e.key === "ArrowUp" ? 5 : e.key === "ArrowLeft" || e.key === "ArrowDown" ? -5 : 0;
    if (!by) return;
    e.preventDefault();
    const next = clampSticker({ ...s, rotate: s.rotate + by });
    setSticker(next);
    p.announce(`Rotated to ${next.rotate} degrees.`);
  };

  // ---- FEAT-16h sticker resize handle (on its corner): drag away from the centre to grow; the shape keeps its ratio.
  const resizeBy = (s: Sticker, by: number) => {
    const next = resizeSticker(s, s.size + by, scale);
    setSticker(next);
    p.announce(next.size === s.size ? "Sticker is at its size limit." : `Sticker size ${next.size} px.`);
  };
  const startGrow = (e: PointerEvent, s: Sticker, cx: number, cy: number) => {
    if (e.button !== 0) return;
    e.preventDefault();
    e.stopPropagation();
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    const box = boardRef.current?.getBoundingClientRect();
    if (!box) return;
    const ax = box.left + BOARD_PAD + cx;
    const ay = box.top + BOARD_PAD + cy;
    p.onSelectSticker(s.id);
    setGrow({ id: s.id, cx: ax, cy: ay, d0: Math.max(1, Math.hypot(e.clientX - ax, e.clientY - ay)), from: s.size });
  };
  const moveGrow = (e: PointerEvent) => {
    if (!grow) return;
    const s = stickers.find((x) => x.id === grow.id);
    if (!s) return;
    const d = Math.hypot(e.clientX - grow.cx, e.clientY - grow.cy);
    setSticker(resizeSticker(s, (grow.from * d) / grow.d0, scale));
  };
  const endGrow = () => {
    if (!grow) return;
    const s = stickers.find((x) => x.id === grow.id);
    if (s) p.announce(`Sticker size ${s.size} px.`);
    setGrow(null);
  };
  const onGrowKey = (e: KeyboardEvent, s: Sticker) => {
    const by = e.key === "ArrowRight" || e.key === "ArrowUp" ? 8 : e.key === "ArrowLeft" || e.key === "ArrowDown" ? -8 : 0;
    if (!by) return;
    e.preventDefault();
    resizeBy(s, by);
  };

  /** Where a sticker sits on the inner board, in px. FEAT-16h: up to `overhang` px past the edge. */
  const O = STICKER_LIMITS.overhang;
  const stickerBox = (s: Sticker) => ({ left: Math.max(-O, Math.min(s.x * scale, width - s.size + O)), top: s.y, size: s.size });

  const stickerEl = (s: Sticker) => {
    const u = p.uploads?.find((x) => x.id === s.uploadId);
    if (!u) return null;
    const live = editing && p.stickerMode;
    const b = stickerBox(s);
    const style = {
      left: b.left,
      top: b.top,
      width: b.size,
      height: b.size,
      transform: `rotate(${s.rotate}deg)`,
      // Widgets sit at 100: front stickers 101..150, behind ones 50..99.
      zIndex: 100 + s.z,
    };
    const img = (
      // eslint-disable-next-line @next/next/no-img-element -- user images from Blob storage, any size
      <img src={u.url} alt="" draggable={false} className="pointer-events-none size-full select-none object-contain" />
    );
    if (!live) {
      return (
        <div key={s.id} aria-hidden="true" className="pointer-events-none absolute" style={style}>
          {img}
        </div>
      );
    }
    const selected = p.selectedSticker === s.id;
    return (
      <button
        key={s.id}
        type="button"
        aria-label={`Sticker, ${s.z > 0 ? "in front of" : "behind"} the widgets${selected ? ", selected" : ""}. Arrow keys move it.`}
        aria-pressed={selected}
        onPointerDown={(e) => startSDrag(e, s)}
        onPointerEnter={() => showControls(s.id)}
        onPointerLeave={hideControls}
        onFocus={() => showControls(s.id)}
        onPointerMove={moveSDrag}
        onPointerUp={() => setSDrag(null)}
        onPointerCancel={() => setSDrag(null)}
        onClick={() => p.onSelectSticker(s.id)}
        onKeyDown={(e) => onStickerKey(e, s)}
        className={`absolute cursor-grab touch-none rounded-[4px] p-0 outline-offset-[6px] active:cursor-grabbing focus-visible:outline-2 focus-visible:outline-focus-ring ${selected || hover === s.id ? "outline outline-[1.5px] outline-[color:var(--bb-pick)]" : ""}`}
        style={style}
      >
        {img}
      </button>
    );
  };

  // ---- the hovered (or selected) sticker's controls: above every widget and sticker, never rotated.
  const activeId = editing && p.stickerMode && !sDrag ? (spin?.id ?? grow?.id ?? menu ?? hover ?? p.selectedSticker) : null;
  const active = activeId ? stickers.find((x) => x.id === activeId) : undefined;
  const activeUpload = active ? p.uploads?.find((u) => u.id === active.uploadId) : undefined;
  const controls = (() => {
    if (!active || !activeUpload) return null;
    const b = stickerBox(active);
    const cx = b.left + b.size / 2;
    const cy = b.top + b.size / 2;
    const t = (active.rotate * Math.PI) / 180;
    // The rotate handle: just past the bottom-right corner, turning with the sticker.
    const reach = b.size / 2 + 24 / Math.SQRT2;
    const hx = cx + reach * (Math.cos(t) - Math.sin(t));
    const hy = cy + reach * (Math.sin(t) + Math.cos(t));
    // The layer pill: 30 px under the rotated sticker's outline.
    const half = (b.size / 2) * (Math.abs(Math.cos(t)) + Math.abs(Math.sin(t)));
    const barTop = Math.min(cy + half + 30, Math.max(0, height - 2 * BOARD_PAD - 44));
    const rotating = spin?.id === active.id;
    const growing = grow?.id === active.id;
    // FEAT-16h the resize handle: on the top-right corner, turning with the sticker.
    const h = b.size / 2;
    const gx = cx + h * (Math.cos(t) + Math.sin(t));
    const gy = cy + h * (Math.sin(t) - Math.cos(t));
    const ghost = active.z < 0 && p.selectedSticker === active.id;
    const keep = {
      onPointerEnter: () => showControls(active.id),
      onPointerLeave: hideControls,
    };
    return (
      <div className="pointer-events-none absolute inset-0" style={{ zIndex: 300 }}>
        {ghost && (
          // Behind a widget and selected: a faded copy with a dashed outline shows where it is.
          <div
            aria-hidden="true"
            className="absolute rounded-[4px] opacity-35 outline-dashed outline-[1.5px] outline-offset-[6px]"
            style={{ left: b.left, top: b.top, width: b.size, height: b.size, transform: `rotate(${active.rotate}deg)`, outlineColor: PICK }}
          >
            {/* eslint-disable-next-line @next/next/no-img-element -- user images from Blob storage */}
            <img src={activeUpload.url} alt="" draggable={false} className="size-full select-none object-contain" />
          </div>
        )}
        <button
          type="button"
          aria-label={`Rotate sticker, now ${active.rotate} degrees. Drag, or use the arrow keys.`}
          title="Rotate (hold Shift to snap)"
          {...keep}
          onPointerDown={(e) => startSpin(e, active, cx, cy)}
          onPointerMove={moveSpin}
          onPointerUp={endSpin}
          onPointerCancel={() => setSpin(null)}
          onKeyDown={(e) => onSpinKey(e, active)}
          className={`pointer-events-auto absolute grid size-8 -translate-x-1/2 -translate-y-1/2 cursor-grab touch-none place-items-center rounded-full border border-solid shadow-md active:cursor-grabbing focus-visible:outline-2 focus-visible:outline-focus-ring ${
            rotating ? "border-transparent text-white" : "border-black/10 bg-white text-neutral-800"
          }`}
          style={{ left: hx, top: hy, background: rotating ? PICK : undefined }}
        >
          <RotateCw aria-hidden="true" className="size-4" />
        </button>
        <button
          type="button"
          aria-label={`Resize sticker, now ${active.size} px. Drag the corner, or use the arrow keys.`}
          title="Resize"
          {...keep}
          onPointerDown={(e) => startGrow(e, active, cx, cy)}
          onPointerMove={moveGrow}
          onPointerUp={endGrow}
          onPointerCancel={() => setGrow(null)}
          onKeyDown={(e) => onGrowKey(e, active)}
          className={`pointer-events-auto absolute grid size-6 -translate-x-1/2 -translate-y-1/2 cursor-nesw-resize touch-none place-items-center rounded-full border-2 border-solid shadow-md focus-visible:outline-2 focus-visible:outline-focus-ring ${
            growing ? "border-white" : "border-[color:var(--bb-pick)] bg-white"
          }`}
          style={{ left: gx, top: gy, background: growing ? PICK : undefined }}
        >
          <MoveDiagonal2 aria-hidden="true" className={`size-3 rotate-90 ${growing ? "text-white" : "text-neutral-800"}`} />
        </button>
        {growing && (
          <span
            aria-hidden="true"
            className="absolute -translate-x-1/2 rounded-[4px] px-1.5 py-0.5 text-xs font-bold text-white shadow-sm"
            style={{ left: gx, top: gy - 34, background: PICK }}
          >
            {active.size} px
          </span>
        )}
        {rotating && (
          <span
            aria-hidden="true"
            className="absolute -translate-x-1/2 rounded-[4px] px-1.5 py-0.5 text-xs font-bold text-white shadow-sm"
            style={{ left: hx, top: hy + 22, background: PICK }}
          >
            {active.rotate}°
          </span>
        )}
        {!rotating && !growing && (
          <div
            role="toolbar"
            aria-label={`Sticker layer, ${active.z > 0 ? "in front of" : "behind"} the widgets`}
            {...keep}
            className="pointer-events-auto absolute flex -translate-x-1/2 items-center gap-1 rounded-[6px] border border-solid border-th-edge bg-surface-raised p-1 text-sm text-th-ink-hd shadow-md"
            style={{ left: cx, top: barTop }}
          >
            <button type="button" className="inline-flex min-h-9 items-center gap-1 rounded-[4px] px-2 hover:bg-surface-sunken focus-visible:outline-2 focus-visible:outline-focus-ring" onClick={() => layer(active, 1)} aria-keyshortcuts="]">
              <BringToFront aria-hidden="true" className="size-4" />
              Forward
            </button>
            <button type="button" className="inline-flex min-h-9 items-center gap-1 rounded-[4px] px-2 hover:bg-surface-sunken focus-visible:outline-2 focus-visible:outline-focus-ring" onClick={() => layer(active, -1)} aria-keyshortcuts="[">
              <SendToBack aria-hidden="true" className="size-4" />
              Back
            </button>
            <span aria-hidden="true" className="mx-0.5 h-5 w-px bg-[var(--border)]" />
            <div className="relative">
              <button
                type="button"
                aria-label="More sticker options"
                aria-haspopup="menu"
                aria-expanded={menu === active.id}
                className="grid size-9 place-items-center rounded-[4px] hover:bg-surface-sunken focus-visible:outline-2 focus-visible:outline-focus-ring"
                onClick={() => setMenu(menu === active.id ? null : active.id)}
              >
                <MoreHorizontal aria-hidden="true" className="size-4" />
              </button>
              {menu === active.id && (
                <div
                  role="menu"
                  tabIndex={-1}
                  aria-label="Sticker options"
                  className="absolute right-0 top-full mt-1 w-44 rounded-[6px] border border-solid border-th-edge bg-surface-raised p-1 shadow-lg"
                  onKeyDown={(e) => {
                    if (e.key === "Escape") setMenu(null);
                  }}
                >
                  <button type="button" role="menuitem" className={MENU_ITEM} onClick={() => toEnd(active, "front")}>
                    <BringToFront aria-hidden="true" className="size-4" />
                    Bring to front
                  </button>
                  <button type="button" role="menuitem" className={MENU_ITEM} onClick={() => toEnd(active, "back")}>
                    <SendToBack aria-hidden="true" className="size-4" />
                    Send to back
                  </button>
                  <button type="button" role="menuitem" className={MENU_ITEM} disabled={stickers.length >= MAX_STICKERS} onClick={() => duplicate(active)}>
                    <Copy aria-hidden="true" className="size-4" />
                    Duplicate
                  </button>
                  <button type="button" role="menuitem" className={`${MENU_ITEM} text-th-prio-high`} onClick={() => remove(active)}>
                    <Trash2 aria-hidden="true" className="size-4" />
                    Delete
                  </button>
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    );
  })();

  return (
    <div
      ref={boardRef}
      // `isolation: isolate`: the widgets' and stickers' z-indexes stay inside the board, so every dialog
      // (add task, timers, confirms) opens above them.
      // FEAT-16h: not clipped, so stickers and long text can run past the edge; the background is clipped instead.
      className="relative isolate max-w-full rounded-[var(--dash-r-card)]"
      style={{ height, width: p.width }}
      onPointerDown={(e) => {
        if (editing && p.stickerMode && (e.target === e.currentTarget || (e.target as HTMLElement).dataset.boardInner !== undefined)) p.onSelectSticker(null);
      }}
    >
      {bg && (
        <div aria-hidden="true" className="absolute inset-0 overflow-hidden rounded-[var(--dash-r-card)]" style={bg}>
          {layout.background?.kind === "image" && layout.background.soften && <div className="absolute inset-0" style={SOFTEN_STYLE} />}
        </div>
      )}
      <div data-board-inner="" className="absolute" style={{ ...BOARD_TOKENS, left: BOARD_PAD, top: BOARD_PAD, width, height: height - 2 * BOARD_PAD }}>
      {editing && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 opacity-60"
          style={{
            backgroundImage: `linear-gradient(90deg, color-mix(in srgb, var(--border) 70%, transparent) 1px, transparent 1px), linear-gradient(color-mix(in srgb, var(--border) 70%, transparent) 1px, transparent 1px)`,
            backgroundSize: `${(width + G.gap) / G.cols}px ${G.rowHeight + G.gap}px`,
          }}
        />
      )}
      <TextEditContext.Provider value={editing && !p.stickerMode ? { editingId: textEdit, setEditingId: setTextEdit } : null}>
      {!p.hideStickers && stickers.map(stickerEl)}
      {wide.map((w) => {
        const r = rectToPx(w, width);
        const dragging = drag?.id === w.id;
        const limit = dragging ? drag.limit : null;
        const resizing = dragging && drag.mode === "resize";
        const typing = w.type === "text" && textEdit === w.id;
        return (
          <div
            key={w.id}
            // A Text widget being typed in rises above its neighbours so its floating toolbar shows.
            className={`absolute ${dragging ? "opacity-90 shadow-lg" : "transition-[left,top,width,height] duration-150"} ${editing && p.stickerMode ? "pointer-events-none" : ""} has-[[data-text-editing]]:!z-[250]`}
            style={{ left: r.left, top: r.top, width: r.width, height: r.height, zIndex: dragging ? 200 : 100 }}
            onDoubleClick={w.type === "text" && editing && !p.stickerMode ? () => setTextEdit(w.id) : undefined}
          >
            {/* FEAT-16h: a Text widget is inert like the others while the layout is edited, until you type in it. */}
            <div className={`size-full [&>*]:h-full ${w.type === "text" ? "" : "overflow-hidden"}`} inert={editing && w.type !== "note" && !typing ? true : undefined}>
              <WidgetSizeContext.Provider value={{ w: w.w, h: w.h }}>{p.renderWidget(w)}</WidgetSizeContext.Provider>
            </div>
            {editing && !p.stickerMode && !typing && (
              <>
                <div
                  className={`pointer-events-none absolute inset-0 rounded-[var(--dash-r-card)] ${
                    limit ? "outline outline-2 outline-[color:var(--bb-limit)]" : resizing ? "outline-dashed outline-2 outline-[var(--acc)]" : "outline outline-2 outline-[color-mix(in_srgb,var(--acc)_70%,transparent)]"
                  }`}
                />
                {resizing && (
                  <span aria-hidden="true" className="pointer-events-none absolute -bottom-7 right-0 rounded-[4px] bg-[color:var(--acc)] px-1.5 py-0.5 text-xs font-bold text-on-accent shadow-sm">
                    {w.w}×{w.h}
                  </span>
                )}
                {limit && (
                  <span role="status" className="pointer-events-none absolute -bottom-7 right-12 whitespace-nowrap rounded-[4px] bg-[color:var(--bb-limit)] px-2 py-0.5 text-xs font-semibold text-white shadow-sm">
                    {limit}
                  </span>
                )}
                <div className="absolute left-2 top-2 flex items-center gap-1">
                  <button
                    type="button"
                    className={`${CTL} cursor-grab touch-none active:cursor-grabbing`}
                    aria-label={`Move ${WIDGET_LABELS[w.type].name}. Arrow keys move it one cell.`}
                    aria-describedby={`bb-size-${w.id}`}
                    onPointerDown={(e) => startDrag(e, w, "move")}
                    onPointerMove={moveDrag}
                    onPointerUp={endDrag}
                    onPointerCancel={() => setDrag(null)}
                    onKeyDown={(e) => onHandleKey(e, w, "move")}
                  >
                    <GripVertical aria-hidden="true" className="size-5" />
                  </button>
                  <span id={`bb-size-${w.id}`} className="rounded bg-surface-raised px-1.5 py-0.5 text-xs text-th-ink-sub shadow-sm">
                    {sizeLabel(w.type, w.w, w.h)}
                  </span>
                </div>
                {w.type === "text" && (
                  <button type="button" className={`${CTL} absolute right-14 top-2`} aria-label="Edit text" title="Edit text (or double-click)" onClick={() => setTextEdit(w.id)}>
                    <PenLine aria-hidden="true" className="size-5" />
                  </button>
                )}
                <button
                  type="button"
                  className={`${CTL} absolute right-2 top-2`}
                  aria-label={`Remove ${WIDGET_LABELS[w.type].name}`}
                  onClick={() => {
                    p.onChange(removeWidget(layout, w.id));
                    p.announce(`${WIDGET_LABELS[w.type].name} removed.`);
                  }}
                >
                  <X aria-hidden="true" className="size-5" />
                </button>
                <button
                  type="button"
                  className={`${CTL} absolute bottom-1 right-1 cursor-nwse-resize touch-none`}
                  aria-label={`Resize ${WIDGET_LABELS[w.type].name}. Arrow keys change its size.`}
                  onPointerDown={(e) => startDrag(e, w, "resize")}
                  onPointerMove={moveDrag}
                  onPointerUp={endDrag}
                  onPointerCancel={() => setDrag(null)}
                  onKeyDown={(e) => onHandleKey(e, w, "resize")}
                >
                  <MoveDiagonal2 aria-hidden="true" className="size-5" />
                </button>
              </>
            )}
          </div>
        );
      })}
      </TextEditContext.Provider>
      {controls}
      </div>
    </div>
  );
}
