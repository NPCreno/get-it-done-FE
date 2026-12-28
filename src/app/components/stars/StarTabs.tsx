"use client";
import { useCallback, useEffect, useRef, useSyncExternalStore, type ReactNode } from "react";
import { STAR_COPY, STAR_VIEWS, nextStarView, starViewKey, starViewOf, type StarView } from "@/lib/stars";
import { cn } from "@/lib/utils";
import { StarIcon } from "./StarButton";
import { starFocus } from "./useTaskStar";

const listeners = new Set<() => void>();
/** The choice for this visit, when the browser keeps nothing (private mode). */
const memory = new Map<string, StarView>();

function readView(list: string): StarView {
  try {
    return starViewOf(window.localStorage.getItem(starViewKey(list)) ?? memory.get(list));
  } catch {
    return memory.get(list) ?? "all";
  }
}

/** The chosen tab of one list ("today" or a project's id), remembered on this device. */
export function useStarView(list: string): [StarView, (v: StarView) => void] {
  const view = useSyncExternalStore(
    useCallback((cb: () => void) => {
      listeners.add(cb);
      return () => void listeners.delete(cb);
    }, []),
    () => readView(list),
    () => "all" as StarView
  );
  const set = useCallback(
    (v: StarView) => {
      memory.set(list, v);
      try {
        window.localStorage.setItem(starViewKey(list), v);
      } catch {
        /* private mode: `memory` has it */
      }
      listeners.forEach((l) => l());
    },
    [list]
  );
  return [view, set];
}

const tabId = (id: string, v: StarView) => `${id}-tab-${v}`;
const panelId = (id: string) => `${id}-panel`;

/** All · Starred n · Starred everywhere n ("All projects" where the card is narrow: a phone, or Today's column). Arrow keys move between the tabs. */
export function StarTabs({
  id,
  view,
  onChange,
  starred,
  everywhere,
}: {
  id: string;
  view: StarView;
  onChange: (v: StarView) => void;
  starred: number;
  /** Undefined until the list has loaded. */
  everywhere: number | undefined;
}) {
  const ref = useRef<HTMLDivElement>(null);
  // Unstarring on a starred tab takes the row away, and the focus with it: the selected tab gets it.
  useEffect(() => {
    const el = starFocus.el;
    if (!el || el.isConnected || document.activeElement !== document.body) return;
    starFocus.el = null;
    ref.current?.querySelector<HTMLElement>('[aria-selected="true"]')?.focus({ preventScroll: true });
  }, [starred, everywhere]);

  const label: Record<StarView, ReactNode> = {
    all: STAR_COPY.all,
    starred: STAR_COPY.starred,
    everywhere: (
      <>
        <span className="[@container(min-width:380px)]:hidden">{STAR_COPY.everywhereShort}</span>
        <span className="hidden [@container(min-width:380px)]:inline">{STAR_COPY.everywhere}</span>
      </>
    ),
  };
  const count: Record<StarView, number | undefined> = { all: undefined, starred, everywhere };

  return (
    <div className="w-full [container-type:inline-size]">
    <div
      ref={ref}
      role="tablist"
      aria-label={STAR_COPY.tabsLabel}
      className="flex w-full gap-0.5 self-start rounded-field border border-border bg-surface-raised p-[3px] [@container(min-width:380px)]:inline-flex [@container(min-width:380px)]:w-auto"
    >
      {STAR_VIEWS.map((v) => {
        const on = v === view;
        return (
          <button
            key={v}
            type="button"
            role="tab"
            id={tabId(id, v)}
            aria-selected={on}
            aria-controls={panelId(id)}
            aria-label={v === "everywhere" ? `${STAR_COPY.everywhere}${everywhere === undefined ? "" : ` ${everywhere}`}` : undefined}
            tabIndex={on ? 0 : -1}
            onClick={() => onChange(v)}
            onKeyDown={(e) => {
              const next = nextStarView(v, e.key);
              if (!next) return;
              e.preventDefault();
              onChange(next);
              ref.current?.querySelector<HTMLElement>(`#${CSS.escape(tabId(id, next))}`)?.focus();
            }}
            className={cn(
              "inline-flex min-h-11 flex-1 items-center justify-center gap-1.5 whitespace-nowrap rounded-[8px] px-2.5 font-body text-[13px] font-semibold leading-5 sm:min-h-9 [@container(min-width:380px)]:flex-none [@container(min-width:380px)]:px-3.5",
              "focus-visible:[outline-style:solid] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus-ring",
              on ? "bg-accent-subtle text-primary" : "text-secondary hover:bg-surface-sunken"
            )}
          >
            {v === "all" ? null : <StarIcon on size="tab" />}
            {label[v]}
            {count[v] === undefined ? null : <span className="font-medium">{count[v]}</span>}
          </button>
        );
      })}
    </div>
    </div>
  );
}

/** What the tabs switch. */
export function StarPanel({ id, view, className, children }: { id: string; view: StarView; className?: string; children: ReactNode }) {
  return (
    <div role="tabpanel" id={panelId(id)} aria-labelledby={tabId(id, view)} className={className}>
      {children}
    </div>
  );
}

/** "Nothing starred here yet", and the everywhere tab's own words. */
export function StarEmpty({ everywhere = false }: { everywhere?: boolean }) {
  return (
    <div className="flex flex-1 flex-col items-center justify-center gap-2 px-4 py-10 text-center">
      <span className="text-secondary">
        <StarIcon on={false} size="editor" />
      </span>
      <h3 className="font-heading text-lg leading-6 text-primary [font-weight:var(--w-heading)]">
        {everywhere ? STAR_COPY.everywhereEmptyTitle : STAR_COPY.emptyTitle}
      </h3>
      <p className="text-sm leading-5 text-secondary">{everywhere ? STAR_COPY.everywhereEmptyBody : STAR_COPY.emptyBody}</p>
    </div>
  );
}
