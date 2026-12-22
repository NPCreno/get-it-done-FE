"use client";
import { useCallback, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { Eye, EyeOff, LayoutGrid } from "lucide-react";
import type { Layout, Upload, Widget, WidgetType } from "@/app/contracts/bulletin";
import type { Project } from "@/app/contracts/responses";
import type { ToastController } from "@/hooks/toastController";
import { TEXT_DEFAULTS, removeWidget, resetWidgets } from "@/lib/bulletin/layout";
import { isStale, useDeleteUpload, useLayout, useSaveLayout, useUploads } from "@/lib/query/bulletin";
import { BULLETIN_MESSAGES } from "@/app/contracts/bulletin";
import { DASH_SUB } from "@/app/components/dashboard/dashClasses";
import BulletinBoard from "./BulletinBoard";
import BoardWidget from "./BoardWidget";
import EditPanel, { type PanelTab } from "./EditPanel";
import FocusWidget from "./FocusWidget";
import NoteWidget from "./NoteWidget";
import PhoneDashboard, { WIDGET_NAME } from "./PhoneDashboard";
import TextWidget from "./TextWidget";
import WidgetBoundary from "@/app/components/errors/WidgetBoundary";
import { useImageUpload } from "./useImageUpload";

const BTN =
  "inline-flex min-h-11 items-center justify-center gap-1.5 rounded-[var(--dash-r-ctl)] border border-solid border-th-edge bg-surface-raised px-4 text-sm font-semibold text-th-ink-hd hover:bg-surface-sunken disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus-ring";
const PRIMARY = `${BTN} border-transparent bg-[image:var(--dash-btn)] text-on-accent`;
const HIDE_KEY = "gid_bulletin_hide_stickers";

/** The Today cards that exist once (built by the dashboard body, which owns their data). */
export type BulletinCards = Partial<Record<Exclude<WidgetType, "board" | "focus" | "note" | "text">, ReactNode>>;

export interface BulletinViewProps {
  cards: BulletinCards;
  projects: readonly Project[];
  toast: ToastController;
}

function useWidth() {
  const ref = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(0);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    // FEAT-16f: the canvas fills the content column (no 1040 px cap).
    const ro = new ResizeObserver(([e]) => setWidth(Math.floor(e.contentRect.width)));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return { ref, width };
}

/**
 * FEAT-16 the Bulletin dashboard: the saved layout of widgets, with Edit layout (wide) or Arrange (phone).
 * Changes stay in a draft until Done saves the whole layout; Cancel drops them.
 */
export default function BulletinView({ cards, projects, toast }: BulletinViewProps) {
  const layoutQ = useLayout();
  const uploadsQ = useUploads();
  const save = useSaveLayout();
  const delUpload = useDeleteUpload();
  const { ref, width } = useWidth();
  const wide = width >= 900;

  const [draft, setDraft] = useState<Layout | null>(null);
  const [tab, setTab] = useState<PanelTab>("widgets");
  const [selected, setSelected] = useState<string | null>(null);
  const [live, setLive] = useState("");
  const [hideStickers, setHideStickers] = useState(false);
  useEffect(() => {
    try {
      setHideStickers(localStorage.getItem(HIDE_KEY) === "1");
    } catch {
      // Private mode: stickers show.
    }
  }, []);

  const editing = draft !== null;
  const shown = draft ?? layoutQ.data ?? null;
  const dirty = editing && JSON.stringify(draft) !== JSON.stringify(layoutQ.data);

  useEffect(() => {
    if (!dirty) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  const announce = useCallback((m: string) => setLive(m), []);
  const error = useCallback(
    (description: string) => toast.show({ title: "Something Went Wrong", description, tone: "error" }),
    [toast]
  );
  const upload = useImageUpload(error);

  const begin = () => {
    if (!layoutQ.data) return;
    setDraft(structuredClone(layoutQ.data));
    setTab("widgets");
    setSelected(null);
    announce(wide ? "Editing layout." : "Arranging the dashboard.");
  };
  const cancel = () => {
    setDraft(null);
    setSelected(null);
    announce("Changes dropped.");
  };
  const done = () => {
    if (!draft) return;
    if (!dirty) {
      setDraft(null);
      return;
    }
    // FEAT-16g: a Text widget left empty is dropped when the layout is saved.
    const blank = draft.wide.filter((w) => w.type === "text" && !w.config.text?.trim());
    const toSave = blank.reduce((l, w) => removeWidget(l, w.id), draft);
    save.mutate(toSave, {
      onSuccess: () => {
        setDraft(null);
        setSelected(null);
        announce("Layout saved.");
      },
      onError: (e) => {
        if (isStale(e)) {
          setDraft(null);
          toast.show({ title: "Layout changed", description: BULLETIN_MESSAGES.stale, tone: "warning" });
        } else error(e.message);
      },
    });
  };

  const deleteImage = (u: Upload) => {
    delUpload.mutate(u.id, {
      onSuccess: () => {
        // The server took it off the saved layout; take it off the draft too.
        setDraft((d) =>
          d && {
            ...d,
            stickers: d.stickers.filter((s) => s.uploadId !== u.id),
            background: d.background?.kind === "image" && d.background.value === u.id ? null : d.background,
          }
        );
        announce("Image deleted.");
      },
      onError: (e) => error(e.message),
    });
  };

  const projectName = (id?: string) => projects.find((p) => p.project_id === id)?.title ?? undefined;
  const nameOf = (w: Widget) => WIDGET_NAME(w, projectName(w.config.projectId));

  const renderInner = (w: Widget): ReactNode => {
    switch (w.type) {
      case "board": {
        const name = projectName(w.config.projectId);
        return name && w.config.projectId ? (
          <BoardWidget id={w.id} projectId={w.config.projectId} name={name} />
        ) : (
          <section className="grid h-full place-items-center rounded-[var(--dash-r-card)] border border-dashed border-th-edge p-4 text-center">
            <p className={DASH_SUB}>This project isn&apos;t available any more. Edit layout to remove the board.</p>
          </section>
        );
      }
      case "note":
        return (
          <NoteWidget
            id={w.id}
            text={w.config.text ?? ""}
            editing={editing}
            onChange={(text) =>
              setDraft((d) => d && { ...d, wide: d.wide.map((x) => (x.id === w.id ? { ...x, config: { ...x.config, text } } : x)) })
            }
          />
        );
      case "text":
        return (
          <TextWidget
            id={w.id}
            config={{ ...TEXT_DEFAULTS, ...w.config, text: w.config.text ?? "" }}
            rows={w.h}
            atTop={w.y === 0}
            editing={editing}
            onChange={(c) => setDraft((d) => d && { ...d, wide: d.wide.map((x) => (x.id === w.id ? { ...x, config: { ...x.config, ...c } } : x)) })}
          />
        );
      case "focus":
        return <FocusWidget />;
      default:
        return cards[w.type];
    }
  };

  // ARCH-04: one widget that throws shows its own fallback in its frame; the board and the other widgets stay.
  // Today's cards already carry their boundary (DashboardView), so only the Bulletin-only widgets get one here.
  const renderWidget = (w: Widget): ReactNode =>
    w.type === "board" || w.type === "note" || w.type === "text" || w.type === "focus" ? (
      <WidgetBoundary key={w.id} name={nameOf(w)}>
        {renderInner(w)}
      </WidgetBoundary>
    ) : (
      renderInner(w)
    );

  const toggleHide = () => {
    const next = !hideStickers;
    setHideStickers(next);
    try {
      localStorage.setItem(HIDE_KEY, next ? "1" : "0");
    } catch {
      // Private mode: only for this visit.
    }
  };

  return (
    <div ref={ref} className="flex w-full flex-col gap-4">
      <div aria-live="polite" className="sr-only">
        {live}
      </div>
      {width > 0 && (
        <>
          {!editing ? (
            <div className="flex flex-wrap items-center justify-end gap-2">
              {wide && shown && shown.stickers.length > 0 && (
                <button type="button" className={BTN} aria-pressed={hideStickers} onClick={toggleHide}>
                  {hideStickers ? <EyeOff aria-hidden="true" className="size-4" /> : <Eye aria-hidden="true" className="size-4" />}
                  {hideStickers ? "Show stickers" : "Hide stickers"}
                </button>
              )}
              <button type="button" className={BTN} onClick={begin} disabled={!layoutQ.data}>
                <LayoutGrid aria-hidden="true" className="size-4" />
                {wide ? "Edit layout" : "Arrange"}
              </button>
            </div>
          ) : (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-[var(--dash-r-card)] border border-solid border-[var(--acc)] bg-[var(--acc-wash)] p-3">
              <p className="min-w-0 flex-1 text-sm text-th-ink-hd">
                {wide ? (
                  <>
                    <strong>Editing layout</strong> · Drag by the handle, resize from the corner. Widgets snap to the grid; the board grows downward, up to 40 rows.
                  </>
                ) : (
                  <>
                    <strong>Arrange dashboard</strong> · On a phone you can reorder, resize and hide widgets. Free placement, backgrounds and stickers are on a bigger screen.
                  </>
                )}
              </p>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  className={BTN}
                  onClick={() => {
                    setDraft((d) => d && resetWidgets(d));
                    announce("Widgets reset to the default layout.");
                  }}
                >
                  Reset to default
                </button>
                <button type="button" className={BTN} onClick={cancel} disabled={save.isPending}>
                  Cancel
                </button>
                <button type="button" className={PRIMARY} onClick={done} disabled={save.isPending}>
                  {save.isPending ? "Saving…" : "Done"}
                </button>
              </div>
            </div>
          )}

          {editing && wide && draft && (
            <EditPanel
              tab={tab}
              onTab={(t) => {
                setTab(t);
                if (t !== "stickers") setSelected(null);
              }}
              draft={draft}
              onChange={setDraft}
              projects={projects}
              uploads={uploadsQ.data}
              uploading={upload.busy}
              onUpload={upload.send}
              onDeleteUpload={deleteImage}
              deleting={delUpload.isPending}
              selectedSticker={selected}
              onSelectSticker={setSelected}
              announce={announce}
            />
          )}

          {!shown ? (
            layoutQ.isError ? (
              <div role="alert" className="flex flex-col items-start gap-2 rounded-[var(--dash-r-card)] border border-solid border-th-edge p-4">
                <p className={DASH_SUB}>Couldn&apos;t load your layout.</p>
                <button type="button" className={BTN} onClick={() => void layoutQ.refetch()}>
                  Try again
                </button>
              </div>
            ) : (
              <div aria-busy="true" className="h-[480px] animate-pulse rounded-[var(--dash-r-card)] bg-th-skeleton">
                <span className="sr-only">Loading your layout</span>
              </div>
            )
          ) : wide ? (
            <BulletinBoard
              layout={shown}
              width={width}
              editing={editing}
              stickerMode={editing && tab === "stickers"}
              hideStickers={!editing && hideStickers}
              uploads={uploadsQ.data}
              renderWidget={renderWidget}
              onChange={setDraft}
              selectedSticker={selected}
              onSelectSticker={setSelected}
              announce={announce}
            />
          ) : (
            <PhoneDashboard layout={shown} arranging={editing} renderWidget={renderWidget} onChange={setDraft} announce={announce} nameOf={nameOf} />
          )}
        </>
      )}
    </div>
  );
}
