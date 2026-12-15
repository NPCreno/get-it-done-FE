"use client";
import { useRef, useState, type KeyboardEvent, type PointerEvent, type ReactNode } from "react";
import { GripVertical, MoveDiagonal2, X } from "lucide-react";
import { BULLETIN_GRID as G, type Layout, type Sticker, type Upload, type Widget } from "@/app/contracts/bulletin";
import { placeWidget, pxToCells, rectToPx, rowsToPx, viewRows, type Rect } from "@/lib/bulletin/grid";
import { removeWidget } from "@/lib/bulletin/layout";
import { clampSticker, shiftLayer } from "@/lib/bulletin/stickers";
import { SOFTEN_STYLE, backgroundStyle } from "./background";
import { WIDGET_LABELS, sizeLabel } from "./catalog";

const CTL =
  "grid size-11 place-items-center rounded-[var(--dash-r-ctl)] border border-solid border-th-edge bg-surface-raised text-th-ink-hd shadow-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus-ring";

type Drag = { id: string; mode: "move" | "resize"; startX: number; startY: number; from: Rect; preview: Widget[] | null };
type StickerDrag = { id: string; startX: number; startY: number; from: { x: number; y: number }; moved: boolean };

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
  const { layout, width, editing } = p;
  const scale = width / G.width;
  const [drag, setDrag] = useState<Drag | null>(null);
  const [sDrag, setSDrag] = useState<StickerDrag | null>(null);
  const boardRef = useRef<HTMLDivElement>(null);

  const wide = drag?.preview ?? layout.wide;
  const stickers = layout.stickers;
  const rows = viewRows(wide, editing);
  const stickerBottom = p.hideStickers ? 0 : stickers.reduce((m, s) => Math.max(m, (s.y + s.size) * scale), 0);
  const height = Math.max(rowsToPx(Math.max(rows, 1)), editing ? 0 : stickerBottom);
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
    setDrag({ id: w.id, mode, startX: e.clientX, startY: e.clientY, from: { x: w.x, y: w.y, w: w.w, h: w.h }, preview: null });
  };
  const moveDrag = (e: PointerEvent) => {
    if (!drag) return;
    const d = pxToCells(e.clientX - drag.startX, e.clientY - drag.startY, width);
    const r = drag.mode === "move" ? { ...drag.from, x: drag.from.x + d.dx, y: drag.from.y + d.dy } : { ...drag.from, w: drag.from.w + d.dx, h: drag.from.h + d.dy };
    setDrag({ ...drag, preview: placeWidget(layout.wide, drag.id, r) ?? drag.preview });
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
    setSticker({ ...s, x: sDrag.from.x + (e.clientX - sDrag.startX) / scale, y: sDrag.from.y + (e.clientY - sDrag.startY) / scale });
    if (!sDrag.moved) setSDrag({ ...sDrag, moved: true });
  };
  const onStickerKey = (e: KeyboardEvent, s: Sticker) => {
    if (!editing || !p.stickerMode) return;
    const step: Record<string, [number, number]> = { ArrowLeft: [-8, 0], ArrowRight: [8, 0], ArrowUp: [0, -8], ArrowDown: [0, 8] };
    if (step[e.key]) {
      e.preventDefault();
      setSticker({ ...s, x: s.x + step[e.key][0], y: s.y + step[e.key][1] });
    } else if ((e.ctrlKey || e.metaKey) && (e.key === "]" || e.key === "[")) {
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

  const stickerEl = (s: Sticker) => {
    const u = p.uploads?.find((x) => x.id === s.uploadId);
    if (!u) return null;
    const live = editing && p.stickerMode;
    const style = {
      left: s.x * scale,
      top: s.y * scale,
      width: s.size * scale,
      height: s.size * scale,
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
        onPointerMove={moveSDrag}
        onPointerUp={() => setSDrag(null)}
        onPointerCancel={() => setSDrag(null)}
        onClick={() => p.onSelectSticker(s.id)}
        onKeyDown={(e) => onStickerKey(e, s)}
        className={`absolute cursor-grab touch-none rounded-md p-0 active:cursor-grabbing focus-visible:outline-2 focus-visible:outline-focus-ring ${selected ? "outline-dashed outline-2 outline-[var(--acc)]" : ""}`}
        style={style}
      >
        {img}
      </button>
    );
  };

  return (
    <div
      ref={boardRef}
      className="relative max-w-full overflow-hidden rounded-[var(--dash-r-card)]"
      style={{ height, width }}
      onPointerDown={(e) => {
        if (editing && p.stickerMode && e.target === e.currentTarget) p.onSelectSticker(null);
      }}
    >
      {bg && (
        <div aria-hidden="true" className="absolute inset-0" style={bg}>
          {layout.background?.kind === "image" && layout.background.soften && <div className="absolute inset-0" style={SOFTEN_STYLE} />}
        </div>
      )}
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
      {!p.hideStickers && stickers.map(stickerEl)}
      {wide.map((w) => {
        const r = rectToPx(w, width);
        const dragging = drag?.id === w.id;
        return (
          <div
            key={w.id}
            className={`absolute ${dragging ? "opacity-90 shadow-lg" : "transition-[left,top,width,height] duration-150"} ${editing && p.stickerMode ? "pointer-events-none" : ""}`}
            style={{ left: r.left, top: r.top, width: r.width, height: r.height, zIndex: dragging ? 200 : 100 }}
          >
            <div className="size-full overflow-hidden [&>*]:h-full" inert={editing && w.type !== "note" ? true : undefined}>
              {p.renderWidget(w)}
            </div>
            {editing && !p.stickerMode && (
              <>
                <div className="absolute inset-0 rounded-[var(--dash-r-card)] outline-dashed outline-2 outline-[var(--acc)] pointer-events-none" />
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
    </div>
  );
}
