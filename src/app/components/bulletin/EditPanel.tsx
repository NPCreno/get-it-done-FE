"use client";
import { useId, useRef, useState, type ChangeEvent } from "react";
import { ArrowDown, ArrowUp, RotateCw, Trash2, Upload as UploadIcon } from "lucide-react";
import {
  BACKGROUND_PATTERNS,
  BACKGROUND_THEMES,
  MAX_STICKERS,
  STICKER_LIMITS,
  UPLOAD_LIMITS,
  WIDGET_SIZES,
  type Background,
  type Layout,
  type Upload,
  type UploadKind,
} from "@/app/contracts/bulletin";
import type { Project } from "@/app/contracts/responses";
import { addWidget, canAdd } from "@/lib/bulletin/layout";
import { addSticker, clampSticker, layers, shiftLayer } from "@/lib/bulletin/stickers";
import { DASH_CS } from "@/app/components/dashboard/dashClasses";
import { PATTERN_LABELS, THEME_LABELS, backgroundStyle } from "./background";
import { CATALOG_ORDER, WIDGET_LABELS } from "./catalog";

export type PanelTab = "widgets" | "background" | "stickers";

const BTN =
  "inline-flex min-h-11 items-center justify-center gap-1.5 rounded-[var(--dash-r-ctl)] border border-solid border-th-edge bg-surface-raised px-3 text-sm font-semibold text-th-ink-hd hover:bg-surface-sunken disabled:cursor-not-allowed disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus-ring";
const H3 = "text-sm font-bold text-th-ink-hd";

export interface EditPanelProps {
  tab: PanelTab;
  onTab: (t: PanelTab) => void;
  draft: Layout;
  onChange: (next: Layout) => void;
  projects: readonly Project[];
  uploads: readonly Upload[] | undefined;
  uploading: UploadKind | null;
  onUpload: (kind: UploadKind, file: File) => Promise<Upload | null>;
  onDeleteUpload: (u: Upload) => void;
  deleting: boolean;
  selectedSticker: string | null;
  onSelectSticker: (id: string | null) => void;
  announce: (message: string) => void;
}

/** FEAT-16 the edit panel: add widgets, pick a background, upload and arrange stickers. */
export default function EditPanel(p: EditPanelProps) {
  const base = useId();
  const tabs: [PanelTab, string][] = [
    ["widgets", "Widgets"],
    ["background", "Background"],
    ["stickers", "Stickers"],
  ];
  return (
    <div className="rounded-[var(--dash-r-card)] border border-solid border-th-edge bg-surface-raised p-4">
      <div role="tablist" aria-label="Edit layout" className="mb-3 flex gap-1">
        {tabs.map(([t, label]) => (
          <button
            key={t}
            id={`${base}-tab-${t}`}
            type="button"
            role="tab"
            aria-selected={p.tab === t}
            aria-controls={`${base}-panel-${t}`}
            tabIndex={p.tab === t ? 0 : -1}
            onClick={() => p.onTab(t)}
            onKeyDown={(e) => {
              const i = tabs.findIndex(([x]) => x === t);
              const j = e.key === "ArrowRight" ? (i + 1) % 3 : e.key === "ArrowLeft" ? (i + 2) % 3 : -1;
              if (j >= 0) {
                e.preventDefault();
                p.onTab(tabs[j][0]);
                document.getElementById(`${base}-tab-${tabs[j][0]}`)?.focus();
              }
            }}
            className={`${BTN} ${p.tab === t ? "border-[var(--acc)] bg-[var(--acc-wash)]" : ""}`}
          >
            {label}
          </button>
        ))}
      </div>
      <div role="tabpanel" id={`${base}-panel-${p.tab}`} aria-labelledby={`${base}-tab-${p.tab}`}>
        {p.tab === "widgets" && <WidgetsTab {...p} />}
        {p.tab === "background" && <BackgroundTab {...p} />}
        {p.tab === "stickers" && <StickersTab {...p} />}
      </div>
    </div>
  );
}

function WidgetsTab({ draft, onChange, projects, announce }: EditPanelProps) {
  const free = projects.filter((pr) => canAdd(draft.wide, "board", pr.project_id));
  const [projectId, setProjectId] = useState("");
  const chosen = free.find((pr) => pr.project_id === projectId) ?? free[0];
  const add = (type: (typeof CATALOG_ORDER)[number], config = {}) => {
    const next = addWidget(draft, type, config);
    if (!next) {
      announce("No room for that widget. Remove one or make some space.");
      return;
    }
    onChange(next);
    announce(`${WIDGET_LABELS[type].name} added.`);
  };
  return (
    <ul className="grid grid-cols-1 gap-2 min-[700px]:grid-cols-2">
      {CATALOG_ORDER.filter((t) => t !== "board").map((t) => {
        const ok = canAdd(draft.wide, t);
        const [w, h] = WIDGET_SIZES[t].default;
        return (
          <li key={t} className="flex items-center justify-between gap-3 rounded-[var(--dash-r-ctl)] border border-solid border-th-edge p-3">
            <div className="min-w-0">
              <p className={H3}>{WIDGET_LABELS[t].name}</p>
              <p className={DASH_CS}>
                {WIDGET_LABELS[t].blurb} {w}×{h}
              </p>
            </div>
            <button type="button" className={BTN} disabled={!ok} onClick={() => add(t)}>
              {ok ? "Add" : "Added"}
            </button>
          </li>
        );
      })}
      <li className="flex flex-col gap-2 rounded-[var(--dash-r-ctl)] border border-solid border-th-edge p-3 min-[700px]:col-span-2">
        <p className={H3}>Board</p>
        <p className={DASH_CS}>One project&apos;s open tasks. 3×4 to 4×8, one per project.</p>
        {free.length === 0 ? (
          <p className={DASH_CS}>Every project already has a board here.</p>
        ) : (
          <div className="flex flex-wrap items-center gap-2">
            <label htmlFor="bp-board-project" className="sr-only">
              Project
            </label>
            <select
              id="bp-board-project"
              value={chosen?.project_id ?? ""}
              onChange={(e) => setProjectId(e.target.value)}
              className="min-h-11 rounded-[var(--dash-r-ctl)] border border-solid border-th-edge bg-surface px-2 text-sm text-th-ink-hd"
            >
              {free.map((pr) => (
                <option key={pr.project_id} value={pr.project_id}>
                  {pr.title ?? "Untitled project"}
                </option>
              ))}
            </select>
            <button type="button" className={BTN} disabled={!chosen} onClick={() => chosen && add("board", { projectId: chosen.project_id })}>
              Add board
            </button>
          </div>
        )}
      </li>
    </ul>
  );
}

function FilePick({ kind, label, disabled, onFile }: { kind: UploadKind; label: string; disabled: boolean; onFile: (f: File) => void }) {
  const ref = useRef<HTMLInputElement>(null);
  const id = useId();
  return (
    <>
      <input
        ref={ref}
        id={id}
        type="file"
        className="sr-only"
        tabIndex={-1}
        accept={UPLOAD_LIMITS[kind].types.join(",")}
        onChange={(e: ChangeEvent<HTMLInputElement>) => {
          const f = e.target.files?.[0];
          e.target.value = "";
          if (f) onFile(f);
        }}
      />
      <button type="button" className={BTN} disabled={disabled} onClick={() => ref.current?.click()}>
        <UploadIcon aria-hidden="true" className="size-4" />
        {label}
      </button>
    </>
  );
}

function BackgroundTab({ draft, onChange, uploads, uploading, onUpload, onDeleteUpload, deleting }: EditPanelProps) {
  const set = (bg: Background | null) => onChange({ ...draft, background: bg });
  const bg = draft.background;
  const images = (uploads ?? []).filter((u) => u.kind === "background");
  const full = images.length >= UPLOAD_LIMITS.background.count;
  const swatch = (b: Background) => backgroundStyle(b, uploads) ?? {};
  return (
    <div className="flex flex-col gap-4">
      <section className="flex flex-col gap-2">
        <h3 className={H3}>Colour or pattern</h3>
        <div className="flex flex-wrap gap-2">
          <button type="button" className={BTN} aria-pressed={!bg} onClick={() => set(null)}>
            None
          </button>
          {BACKGROUND_THEMES.map((t) => {
            const b: Background = { kind: "theme", value: t, soften: false };
            const on = bg?.kind === "theme" && bg.value === t;
            return (
              <button key={t} type="button" aria-pressed={on} className={`${BTN} ${on ? "border-[var(--acc)]" : ""}`} onClick={() => set(b)}>
                <span aria-hidden="true" className="size-5 rounded border border-solid border-th-edge" style={swatch(b)} />
                {THEME_LABELS[t]}
              </button>
            );
          })}
          {BACKGROUND_PATTERNS.map((t) => {
            const b: Background = { kind: "pattern", value: t, soften: false };
            const on = bg?.kind === "pattern" && bg.value === t;
            return (
              <button key={t} type="button" aria-pressed={on} className={`${BTN} ${on ? "border-[var(--acc)]" : ""}`} onClick={() => set(b)}>
                <span aria-hidden="true" className="size-5 rounded border border-solid border-th-edge" style={swatch(b)} />
                {PATTERN_LABELS[t]}
              </button>
            );
          })}
        </div>
      </section>
      <section className="flex flex-col gap-2">
        <h3 className={H3}>Your image</h3>
        <div className="flex flex-wrap items-center gap-2">
          <FilePick
            kind="background"
            label={uploading === "background" ? "Uploading…" : "Upload JPG or PNG (up to 5 MB)"}
            disabled={uploading !== null || full}
            onFile={async (f) => {
              const u = await onUpload("background", f);
              if (u) set({ kind: "image", value: u.id, soften: false });
            }}
          />
          {full && <span className={DASH_CS}>Up to {UPLOAD_LIMITS.background.count} images. Delete one to add another.</span>}
        </div>
        {images.length > 0 && (
          <ul className="flex flex-wrap gap-2">
            {images.map((u, i) => {
              const on = bg?.kind === "image" && bg.value === u.id;
              return (
                <li key={u.id} className="flex flex-col items-center gap-1">
                  <button
                    type="button"
                    aria-pressed={on}
                    aria-label={`Use background image ${i + 1}`}
                    onClick={() => set({ kind: "image", value: u.id, soften: bg?.kind === "image" ? bg.soften : false })}
                    className={`h-16 w-24 rounded-md border-2 border-solid bg-cover bg-center ${on ? "border-[var(--acc)]" : "border-th-edge"}`}
                    style={{ backgroundImage: `url("${encodeURI(u.url)}")` }}
                  />
                  <button type="button" className={`${BTN} min-h-9 px-2`} disabled={deleting} onClick={() => onDeleteUpload(u)} aria-label={`Delete background image ${i + 1}`}>
                    <Trash2 aria-hidden="true" className="size-4" />
                  </button>
                </li>
              );
            })}
          </ul>
        )}
        {bg?.kind === "image" && (
          <label className="flex min-h-11 items-center gap-2 text-sm text-th-ink-hd">
            <input type="checkbox" className="size-5" checked={bg.soften} onChange={(e) => set({ ...bg, soften: e.target.checked })} />
            Soften the image
          </label>
        )}
        <p className={DASH_CS}>Widgets and the header stay solid whatever is behind them, so text keeps its contrast.</p>
      </section>
    </div>
  );
}

function StickersTab(p: EditPanelProps) {
  const { draft, onChange, uploads, uploading, onUpload, onDeleteUpload, deleting, selectedSticker, onSelectSticker, announce } = p;
  const lib = (uploads ?? []).filter((u) => u.kind === "sticker");
  const full = lib.length >= UPLOAD_LIMITS.sticker.count;
  const placedFull = draft.stickers.length >= MAX_STICKERS;
  const place = (u: Upload) => {
    const next = addSticker(draft.stickers, u.id, { x: 40 + draft.stickers.length * 24, y: 40 + draft.stickers.length * 24 });
    if (!next) {
      announce(`Up to ${MAX_STICKERS} stickers on a board.`);
      return;
    }
    onChange({ ...draft, stickers: next });
    onSelectSticker(next[next.length - 1].id);
    announce("Sticker placed. Drag it, or use the arrow keys.");
  };
  const sel = draft.stickers.find((s) => s.id === selectedSticker) ?? null;
  const update = (s: typeof sel) => s && onChange({ ...draft, stickers: draft.stickers.map((x) => (x.id === s.id ? clampSticker(s) : x)) });
  const order = layers(draft.stickers);
  const nameOf = (id: string) => `Sticker ${draft.stickers.findIndex((s) => s.id === id) + 1}`;
  return (
    <div className="flex flex-col gap-4">
      <section className="flex flex-col gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <FilePick
            kind="sticker"
            label={uploading === "sticker" ? "Uploading…" : "Upload a PNG sticker"}
            disabled={uploading !== null || full}
            onFile={async (f) => {
              const u = await onUpload("sticker", f);
              if (u && !placedFull) place(u);
            }}
          />
          <span className={DASH_CS}>Up to 1 MB each, {UPLOAD_LIMITS.sticker.count} in your library.</span>
        </div>
        <p className={DASH_CS}>
          Drag one anywhere on the board, on the background or on a widget. Up to {MAX_STICKERS} on a board.
        </p>
        {lib.length > 0 && (
          <ul className="flex flex-wrap gap-2">
            {lib.map((u, i) => (
              <li key={u.id} className="flex flex-col items-center gap-1">
                <button
                  type="button"
                  aria-label={`Place sticker image ${i + 1} on the board`}
                  disabled={placedFull}
                  onClick={() => place(u)}
                  className="grid size-16 place-items-center rounded-md border border-solid border-th-edge bg-surface disabled:opacity-50"
                >
                  {/* eslint-disable-next-line @next/next/no-img-element -- user images from Blob storage */}
                  <img src={u.url} alt="" className="max-h-14 max-w-14 object-contain" />
                </button>
                <button type="button" className={`${BTN} min-h-9 px-2`} disabled={deleting} onClick={() => onDeleteUpload(u)} aria-label={`Delete sticker image ${i + 1}`}>
                  <Trash2 aria-hidden="true" className="size-4" />
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>
      {sel && (
        <section className="flex flex-col gap-2" aria-label={`${nameOf(sel.id)} tools`}>
          <h3 className={H3}>{nameOf(sel.id)}</h3>
          <div className="flex flex-wrap items-center gap-2">
            <button type="button" className={BTN} onClick={() => onChange({ ...draft, stickers: shiftLayer(draft.stickers, sel.id, 1) })} aria-keyshortcuts="Control+]">
              <ArrowUp aria-hidden="true" className="size-4" /> Bring forward
            </button>
            <button type="button" className={BTN} onClick={() => onChange({ ...draft, stickers: shiftLayer(draft.stickers, sel.id, -1) })} aria-keyshortcuts="Control+[">
              <ArrowDown aria-hidden="true" className="size-4" /> Send backward
            </button>
            <button type="button" className={BTN} onClick={() => update({ ...sel, rotate: sel.rotate + 15 })}>
              <RotateCw aria-hidden="true" className="size-4" /> Rotate
            </button>
            <label className="flex min-h-11 items-center gap-2 text-sm text-th-ink-hd">
              Size
              <input
                type="range"
                min={STICKER_LIMITS.minSize}
                max={STICKER_LIMITS.maxSize}
                value={sel.size}
                onChange={(e) => update({ ...sel, size: Number(e.target.value) })}
              />
            </label>
            <button
              type="button"
              className={BTN}
              onClick={() => {
                onChange({ ...draft, stickers: draft.stickers.filter((s) => s.id !== sel.id) });
                onSelectSticker(null);
                announce("Sticker removed.");
              }}
            >
              <Trash2 aria-hidden="true" className="size-4" /> Remove
            </button>
          </div>
        </section>
      )}
      {draft.stickers.length > 0 && (
        <section className="flex flex-col gap-2">
          <h3 className={H3}>Layers, front to back</h3>
          <ol className="flex flex-col gap-1">
            {order.map((e) =>
              e.kind === "widgets" ? (
                <li key="widgets" className={`${DASH_CS} rounded border border-dashed border-th-edge px-2 py-2`}>
                  Widgets
                </li>
              ) : (
                <li key={e.sticker.id}>
                  <button
                    type="button"
                    aria-pressed={selectedSticker === e.sticker.id}
                    onClick={() => onSelectSticker(e.sticker.id)}
                    className={`${BTN} w-full justify-start ${selectedSticker === e.sticker.id ? "border-[var(--acc)]" : ""}`}
                  >
                    {nameOf(e.sticker.id)}
                  </button>
                </li>
              )
            )}
          </ol>
        </section>
      )}
    </div>
  );
}
