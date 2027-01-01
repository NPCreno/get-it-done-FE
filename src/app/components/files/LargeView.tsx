"use client";
import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent, type ReactNode } from "react";
import { ChevronLeft, ChevronRight, Download, X, ZoomIn, ZoomOut } from "lucide-react";
import { Dialog, DialogContent, DialogTitle } from "@/app/components/shadcn/dialog";
import { LAYER } from "@/app/components/ui/layers";
import { badge, downloadHref, fileHref, fileSays, sizeText } from "@/lib/files";
import { useNow } from "@/hooks/useNow";
import { useSessionUserId } from "@/lib/query/queries";
import { cn } from "@/lib/utils";
import { dayWord, type ViewFile } from "./parts";

const MOST = 5;
/** This far is a swipe. */
const SWIPE = 60;
/** Always dark, in every theme: the picture is what is looked at. */
const TOOL =
  "grid size-11 shrink-0 place-items-center rounded-lg bg-white/15 text-white hover:bg-white/30 focus-visible:[outline-style:solid] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white";

interface View {
  scale: number;
  x: number;
  y: number;
}
const WHOLE: View = { scale: 1, x: 0, y: 0 };

/** FEAT-31: one picture over the whole window; ← → go through the others. */
export default function LargeView({ images, id, onMove, onClose }: { images: readonly ViewFile[]; id: string; onMove: (id: string) => void; onClose: () => void }) {
  const at = Math.max(0, images.findIndex((f) => f.id === id));
  const file = images[at];
  const now = useNow();
  const me = useSessionUserId();
  const [view, setView] = useState<View>(WHOLE);
  const [pull, setPull] = useState<{ x: number; y: number } | null>(null);
  const stage = useRef<HTMLDivElement>(null);
  const fingers = useRef(new Map<number, { x: number; y: number }>());
  const from = useRef<{ x: number; y: number; view: View; gap: number } | null>(null);

  const go = (by: 1 | -1) => {
    const next = images[at + by];
    if (!next) return;
    setView(WHOLE);
    onMove(next.id);
  };
  const zoom = (by: number) => setView((v) => inside({ ...v, scale: v.scale * by }));
  const inside = (v: View): View => {
    const scale = Math.min(MOST, Math.max(1, v.scale));
    if (scale === 1) return WHOLE;
    const box = stage.current?.getBoundingClientRect();
    const max = { x: ((box?.width ?? 0) * (scale - 1)) / 2, y: ((box?.height ?? 0) * (scale - 1)) / 2 };
    return { scale, x: Math.min(max.x, Math.max(-max.x, v.x)), y: Math.min(max.y, Math.max(-max.y, v.y)) };
  };

  const onKeyDown = (e: KeyboardEvent) => {
    // The page's own keys mean nothing here; Tab and Esc are the dialog's.
    if (e.key !== "Tab" && e.key !== "Escape") e.stopPropagation();
    const mod = e.ctrlKey || e.metaKey;
    const does: Record<string, () => void> = { ArrowRight: () => go(1), ArrowLeft: () => go(-1), "+": () => zoom(1.5), "=": () => zoom(1.5), "-": () => zoom(1 / 1.5), "0": () => setView(WHOLE) };
    const act = does[e.key];
    if (!act || e.altKey || (mod && e.key.startsWith("Arrow"))) return;
    e.preventDefault();
    act();
  };

  // The browser's own pinch and Ctrl+wheel would zoom the page.
  useEffect(() => {
    const el = stage.current;
    const wheel = (e: WheelEvent) => {
      e.preventDefault();
      if (e.ctrlKey || e.metaKey) setView((v) => inside({ ...v, scale: v.scale * Math.exp(-e.deltaY / 200) }));
      else setView((v) => inside({ ...v, x: v.x - e.deltaX, y: v.y - e.deltaY }));
    };
    el?.addEventListener("wheel", wheel, { passive: false });
    return () => el?.removeEventListener("wheel", wheel);
  }, []);

  const gapOf = () => {
    const [a, b] = [...fingers.current.values()];
    return b ? Math.hypot(a.x - b.x, a.y - b.y) : 0;
  };
  const begin = () => {
    const [a] = [...fingers.current.values()];
    from.current = a ? { ...a, view, gap: gapOf() } : null;
  };
  const down = (e: PointerEvent<HTMLDivElement>) => {
    if ((e.target as Element).closest("button, a")) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    fingers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    begin();
  };
  const move = (e: PointerEvent<HTMLDivElement>) => {
    const start = from.current;
    if (!start || !fingers.current.has(e.pointerId)) return;
    fingers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (fingers.current.size > 1) return setView(inside({ ...start.view, scale: start.view.scale * (gapOf() / (start.gap || 1)) }));
    const [dx, dy] = [e.clientX - start.x, e.clientY - start.y];
    if (start.view.scale > 1) setView(inside({ ...start.view, x: start.view.x + dx, y: start.view.y + dy }));
    else if (e.pointerType !== "mouse") setPull({ x: dx, y: Math.max(0, dy) });
  };
  const up = (e: PointerEvent<HTMLDivElement>) => {
    if (!fingers.current.delete(e.pointerId)) return;
    const p = pull;
    setPull(null);
    begin();
    if (!p || fingers.current.size) return;
    if (p.y > SWIPE && p.y > Math.abs(p.x)) onClose();
    else if (Math.abs(p.x) > SWIPE) go(p.x < 0 ? 1 : -1);
  };

  if (!file) return null;
  const facts = [badge(file.name, file.mime), sizeText(file.bytes)];
  const who = [file.username && (file.user_id === me ? "You" : file.username), file.created_at && dayWord(file.created_at, now)].filter(Boolean).join(", ");
  const arrow = (by: 1 | -1, label: string, icon: ReactNode) =>
    images.length > 1 ? (
      <button type="button" aria-label={label} title={label} aria-disabled={!images[at + by]} onClick={() => go(by)} className={cn(TOOL, "absolute top-1/2 size-12 -translate-y-1/2 rounded-full aria-disabled:opacity-40", by > 0 ? "right-2 md:right-5" : "left-2 md:left-5")}>
        {icon}
      </button>
    ) : null;
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent
        aria-describedby={undefined}
        overlayProps={{ ...({ "data-rich-pop": "" } as object) }}
        overlayClassName={cn("fixed inset-0 bg-neutral-950", LAYER.confirm)}
        className="flex h-dvh w-full flex-col font-body text-white"
        onKeyDown={onKeyDown}
        // The one that opened it takes the focus back.
        onCloseAutoFocus={(e) => e.preventDefault()}
      >
        <header className="flex items-center gap-2 px-3 py-2 md:px-5">
          <DialogTitle className="min-w-0 flex-1 truncate text-[13px] font-normal leading-5">
            <b className="font-bold">{file.name}</b>
            {` · ${[...facts, who].filter(Boolean).join(" · ")}`}
            {images.length > 1 ? ` · ${at + 1} of ${images.length} images` : ""}
          </DialogTitle>
          <button type="button" aria-label="Zoom out" title="Zoom out" onClick={() => zoom(1 / 1.5)} className={cn(TOOL, "max-sm:hidden")}>
            <ZoomOut aria-hidden="true" className="size-5" />
          </button>
          <button type="button" aria-label="Zoom in" title="Zoom in" onClick={() => zoom(1.5)} className={cn(TOOL, "max-sm:hidden")}>
            <ZoomIn aria-hidden="true" className="size-5" />
          </button>
          <a href={downloadHref(file.id)} download={file.name} aria-label={`Download ${file.name}`} title="Download" className={TOOL}>
            <Download aria-hidden="true" className="size-5" />
          </a>
          <button type="button" aria-label="Close" title="Close (Esc)" onClick={onClose} className={TOOL}>
            <X aria-hidden="true" className="size-5" />
          </button>
        </header>
        <div
          ref={stage}
          onPointerDown={down}
          onPointerMove={move}
          onPointerUp={up}
          onPointerCancel={up}
          onDoubleClick={() => setView((v) => (v.scale > 1 ? WHOLE : inside({ ...v, scale: 2.5 })))}
          className={cn("relative min-h-0 flex-1 touch-none select-none overflow-hidden", view.scale > 1 && "cursor-grab active:cursor-grabbing")}
        >
          {/* eslint-disable-next-line @next/next/no-img-element -- behind the session */}
          <img
            key={file.id}
            src={fileHref(file.id)}
            alt={fileSays(file, file.username)}
            draggable={false}
            style={{ transform: `translate(${view.x + (pull?.x ?? 0)}px, ${view.y + (pull?.y ?? 0)}px) scale(${view.scale})` }}
            className="absolute inset-0 m-auto max-h-full max-w-full object-contain p-2 md:px-20"
          />
          {arrow(-1, "Previous image", <ChevronLeft aria-hidden="true" className="size-6" />)}
          {arrow(1, "Next image", <ChevronRight aria-hidden="true" className="size-6" />)}
        </div>
        <p className="px-3 py-2 text-center text-[13px] leading-5 text-white/70 max-md:hidden">{images.length > 1 ? "← → to move · " : ""}Esc to close · pinch or + to zoom</p>
        <p role="status" className="sr-only">{`${file.name}, ${at + 1} of ${images.length}`}</p>
      </DialogContent>
    </Dialog>
  );
}
