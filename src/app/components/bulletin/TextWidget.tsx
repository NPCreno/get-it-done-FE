"use client";
import { createContext, useContext, useEffect, useRef, useState, type CSSProperties } from "react";
import { AlignCenter, AlignLeft } from "lucide-react";
import { NOTE_MAX, TEXT_COLORS, TEXT_STYLES, type TextAlign, type TextColor, type TextStyle } from "@/app/contracts/bulletin";

export type TextConfig = { text: string; style: TextStyle; align: TextAlign; color: TextColor; card: boolean };

const STYLE_LABEL: Record<TextStyle, string> = { heading: "Heading", quote: "Quote", label: "LABEL", hand: "Handwritten" };
const STYLE_NAME: Record<TextStyle, string> = { heading: "Heading", quote: "Quote", label: "Label", hand: "Handwritten" };
const COLOUR: Record<TextColor, string> = { ink: "var(--txt-hd)", accent: "var(--bb-text-accent)", blue: "var(--bb-text-blue)", red: "var(--bb-text-red)" };
const COLOUR_NAME: Record<TextColor, string> = { ink: "Default", accent: "Amber", blue: "Blue", red: "Red" };
const SERIF = 'var(--font-instrument-serif), "Instrument Serif", Georgia, serif';
const HAND = 'var(--font-caveat), "Caveat", cursive';

/** Type size by the widget's height (detailed A): 1 row 26 px, 2 rows 30, 3+ rows 44; labels 14; quotes 75%. */
export function textSize(style: TextStyle, rows: number): number {
  if (style === "label") return 14;
  const base = rows <= 1 ? 26 : rows === 2 ? 30 : 44;
  return style === "quote" ? Math.round(base * 0.75) : base;
}

export function textStyle(c: TextConfig, rows: number): CSSProperties {
  const size = textSize(c.style, rows);
  const base: CSSProperties = { color: COLOUR[c.color], textAlign: c.align, fontSize: size, lineHeight: 1.15 };
  if (c.style === "label") return { ...base, fontWeight: 800, letterSpacing: "0.14em", textTransform: "uppercase", lineHeight: 1.3 };
  if (c.style === "hand") return { ...base, fontFamily: HAND, fontWeight: 600 };
  if (c.style === "quote") return { ...base, fontFamily: SERIF, fontStyle: "italic" };
  return { ...base, fontFamily: SERIF };
}

/**
 * FEAT-16h: which Text widget is being typed in. The board owns it, so the widget's own "Edit text" control
 * (with move, resize and remove) starts typing, like any other widget control.
 */
export const TextEditContext = createContext<{ editingId: string | null; setEditingId: (id: string | null) => void } | null>(null);

const TB_BTN =
  "inline-flex min-h-8 items-center justify-center rounded-[4px] px-2 text-xs font-semibold text-th-ink-hd hover:bg-surface-sunken aria-pressed:bg-surface-sunken focus-visible:outline-2 focus-visible:outline-focus-ring";

/**
 * FEAT-16g: the bulletin's decorative Text widget (detailed A). No card unless "Box: card". While the layout is
 * edited, double-click it or use its "Edit text" control to type; the toolbar floats above with style, alignment,
 * colour and box. Esc or a click outside stops typing. An empty one shows "Type something" and is removed when the
 * layout is saved. FEAT-16h: words that don't fit run past the box (and the board's edge) instead of fading out.
 */
export default function TextWidget({
  id,
  config,
  rows,
  atTop = false,
  editing,
  onChange,
}: {
  id: string;
  config: TextConfig;
  rows: number;
  /** On the board's top row the toolbar opens below the widget, not above it. */
  atTop?: boolean;
  editing: boolean;
  onChange?: (next: TextConfig) => void;
}) {
  const ctx = useContext(TextEditContext);
  const [ownTyping, setOwnTyping] = useState(false);
  const typing = ctx ? ctx.editingId === id : ownTyping;
  const setTyping = (on: boolean) => {
    if (!ctx) setOwnTyping(on);
    else if (on) ctx.setEditingId(id);
    else if (ctx.editingId === id) ctx.setEditingId(null);
  };
  const root = useRef<HTMLDivElement>(null);
  const area = useRef<HTMLTextAreaElement>(null);
  const live = editing && !!onChange;

  const stopRef = useRef(() => setTyping(false));
  stopRef.current = () => setTyping(false);
  useEffect(() => {
    if (!editing) stopRef.current();
  }, [editing]);
  useEffect(() => {
    if (!typing) return;
    area.current?.focus();
    const away = (e: PointerEvent) => {
      if (root.current && !root.current.contains(e.target as Node)) stopRef.current();
    };
    document.addEventListener("pointerdown", away);
    return () => document.removeEventListener("pointerdown", away);
  }, [typing]);

  const set = (patch: Partial<TextConfig>) => onChange?.({ ...config, ...patch });
  const empty = !config.text.trim();
  const look = textStyle(config, rows);
  const box = config.card ? "rounded-[var(--dash-r-card)] border border-solid border-th-edge bg-surface-raised" : "";
  const quoteMark = config.style === "quote" && (
    <span aria-hidden="true" className="mr-0.5 not-italic" style={{ color: "var(--bb-text-accent)", fontFamily: SERIF }}>
      &ldquo;
    </span>
  );

  return (
    <div
      ref={root}
      data-text-editing={typing ? "" : undefined}
      className={`relative flex size-full flex-col justify-center px-3 py-2 ${box} ${typing ? "outline-dashed outline-[1.5px] outline-[var(--acc)]" : ""}`}
      onDoubleClick={() => live && !ctx && setTyping(true)}
    >
      {typing && (
        <div
          role="toolbar"
          aria-label="Text style"
          className={`absolute left-1/2 z-10 flex ${atTop ? "top-full mt-2" : "bottom-full mb-2"} -translate-x-1/2 items-center gap-0.5 whitespace-nowrap rounded-[6px] border border-solid border-th-edge bg-surface-raised p-1 shadow-lg`}
        >
          {TEXT_STYLES.map((s) => (
            <button key={s} type="button" className={TB_BTN} aria-pressed={config.style === s} aria-label={STYLE_NAME[s]} onClick={() => set({ style: s })}>
              <span style={s === "label" ? { letterSpacing: "0.1em" } : s === "hand" ? { fontFamily: HAND, fontSize: 15 } : { fontFamily: SERIF, fontSize: 14, fontStyle: s === "quote" ? "italic" : undefined }}>
                {STYLE_LABEL[s]}
              </span>
            </button>
          ))}
          <span aria-hidden="true" className="mx-1 h-5 w-px bg-[var(--border)]" />
          <button type="button" className={TB_BTN} aria-pressed={config.align === "left"} aria-label="Align left" onClick={() => set({ align: "left" })}>
            <AlignLeft aria-hidden="true" className="size-4" />
          </button>
          <button type="button" className={TB_BTN} aria-pressed={config.align === "center"} aria-label="Align center" onClick={() => set({ align: "center" })}>
            <AlignCenter aria-hidden="true" className="size-4" />
          </button>
          <span aria-hidden="true" className="mx-1 h-5 w-px bg-[var(--border)]" />
          {TEXT_COLORS.map((c) => (
            <button
              key={c}
              type="button"
              aria-label={`${COLOUR_NAME[c]} colour`}
              aria-pressed={config.color === c}
              onClick={() => set({ color: c })}
              className="grid size-8 place-items-center rounded-[4px] hover:bg-surface-sunken aria-pressed:bg-surface-sunken focus-visible:outline-2 focus-visible:outline-focus-ring"
            >
              <span aria-hidden="true" className="size-4 rounded-full border border-solid border-black/15" style={{ background: COLOUR[c] }} />
            </button>
          ))}
          <span aria-hidden="true" className="mx-1 h-5 w-px bg-[var(--border)]" />
          <button type="button" className={TB_BTN} aria-pressed={!config.card} onClick={() => set({ card: false })}>
            No box
          </button>
          <button type="button" className={TB_BTN} aria-pressed={config.card} onClick={() => set({ card: true })}>
            Card
          </button>
        </div>
      )}
      {typing ? (
        <>
          <label htmlFor={`bw-text-${id}`} className="sr-only">
            Text
          </label>
          <textarea
            ref={area}
            id={`bw-text-${id}`}
            value={config.text}
            maxLength={NOTE_MAX}
            rows={1}
            placeholder="Type something"
            onChange={(e) => set({ text: e.target.value })}
            onKeyDown={(e) => {
              if (e.key === "Escape") {
                e.preventDefault();
                setTyping(false);
              }
            }}
            className="min-h-0 w-full flex-1 resize-none bg-transparent p-0 outline-none placeholder:text-th-ink-sub"
            style={look}
          />
        </>
      ) : empty ? (
        live ? (
          ctx ? (
            <p className="grid size-full place-items-center rounded-[4px] border border-dashed border-th-edge text-sm text-th-ink-sub">Type something</p>
          ) : (
            <button
              type="button"
              onClick={() => setTyping(true)}
              className="grid size-full place-items-center rounded-[4px] border border-dashed border-th-edge text-sm text-th-ink-sub focus-visible:outline-2 focus-visible:outline-focus-ring"
            >
              Type something
            </button>
          )
        ) : null
      ) : (
        <div className="relative min-h-0">
          {/* FEAT-16h: the text never shrinks; what doesn't fit runs past the box. */}
          <p className="whitespace-pre-wrap break-words" style={look}>
            {quoteMark}
            {config.text}
          </p>
          {live && !ctx && (
            <button type="button" className="sr-only focus:not-sr-only focus:absolute focus:right-0 focus:top-0 focus:text-xs" onClick={() => setTyping(true)}>
              Edit text
            </button>
          )}
        </div>
      )}
    </div>
  );
}
