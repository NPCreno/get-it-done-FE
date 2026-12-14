"use client";

import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState, useTransition } from "react";
import LoadError from "@/app/components/LoadError";
import ToastHost from "@/app/components/ToastHost";
import { useToastController } from "@/hooks/useToastController";
import type { ApiFailure } from "@/lib/apiClient";
import { CHANGE_TYPE_LABELS } from "@/features/updates/labels";
import { releaseId, updatesPath } from "@/features/updates/select";
import type { ChangeType, Release, ReleaseStub } from "@/features/updates/types";
import { cn } from "@/lib/utils";
import { loadOlderReleases } from "../actions";
import { AnnounceContext } from "./CopyLinkButton";
import { ReleaseEntry } from "./ReleaseEntry";
import { FOCUS } from "./parts";

type Props = {
  /** The first releases the server rendered (filtered, newest first). */
  initial: Release[];
  hasMore: boolean;
  /** Every published version, unfiltered, for the rail. */
  all: ReleaseStub[];
  /** Versions that have at least one row of the current type (all of them when no type is set). */
  matching: string[];
  /** Change types present in the data, for the filter. */
  types: ChangeType[];
  type?: ChangeType;
  focusVersion?: string;
  showTypeFilter: boolean;
};

const prefersReducedMotion = () => typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/** A thrown server action carries no status: offline reads as a network failure, anything else as a server one. */
const olderFailure = (): ApiFailure =>
  typeof navigator !== "undefined" && navigator.onLine === false
    ? { ok: false, status: 0, kind: "network", message: "" }
    : { ok: false, status: 500, kind: "http", message: "" };

/**
 * UPD-01 (handover §4–§8): everything on `/updates` that reacts to the reader: the type filter, the version rail and
 * its scroll-spy, "Show older releases", the deep-link scroll and flash, and "Link copied" (the page's one shared
 * toast). It stays mounted across filter changes and refreshes, so the filter keeps keyboard focus; a new server
 * snapshot (another filter, another version, or an editor's saved preview) replaces the client's release list.
 */
export function UpdatesBody({ initial, hasMore: initialHasMore, all, matching, types, type, focusVersion, showTypeFilter }: Props) {
  const router = useRouter();
  const toast = useToastController();
  const [releases, setReleases] = useState(initial);
  const [hasMore, setHasMore] = useState(initialHasMore);
  const [loadError, setLoadError] = useState<ApiFailure | null>(null);
  const [loading, startLoading] = useTransition();
  const [active, setActive] = useState<string | undefined>(focusVersion ?? initial[0]?.version);
  const [flash, setFlash] = useState<string | undefined>();

  // A new server snapshot (filter, version, or a preview refresh after an editor saves): start again from it.
  const [snapshot, setSnapshot] = useState(initial);
  if (snapshot !== initial) {
    setSnapshot(initial);
    setReleases(initial);
    setHasMore(initialHasMore);
    setLoadError(null);
    setActive(focusVersion ?? initial[0]?.version);
  }

  const announce = useCallback((text: string) => toast.success(text), [toast]);

  const loaded = useMemo(() => new Set(releases.map((r) => r.version)), [releases]);
  const matches = useMemo(() => new Set(matching), [matching]);

  const goTo = useCallback(
    (version: string, { updateUrl }: { updateUrl: boolean }) => {
      const article = document.getElementById(releaseId(version));
      if (!article) return false;
      article.scrollIntoView({ behavior: prefersReducedMotion() ? "auto" : "smooth", block: "start" });
      article.querySelector<HTMLElement>("h2")?.focus({ preventScroll: true });
      setActive(version);
      if (updateUrl) {
        window.history.replaceState(null, "", updatesPath(version, type));
        const headline = releases.find((r) => r.version === version)?.headline;
        if (headline) document.title = `Get It Done ${version}: ${headline}`;
      }
      return true;
    },
    [releases, type],
  );

  // Deep link (`/updates/1.8.0`): scroll to the release, focus its title and flash its outline for 2 s. Once per
  // focus version: a preview refresh or a filter change does not jump the reader back.
  useEffect(() => {
    if (!focusVersion) return;
    if (goTo(focusVersion, { updateUrl: false })) {
      setFlash(focusVersion);
      const t = setTimeout(() => setFlash(undefined), 2000);
      return () => clearTimeout(t);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [focusVersion]);

  // Scroll-spy: the release crossing the line 30% down the viewport is "in view". The band is set in pixels from
  // the viewport's height (a percentage rootMargin is not reliable across browsers), and rebuilt on resize.
  const [viewportHeight, setViewportHeight] = useState(0);
  useEffect(() => {
    const read = () => setViewportHeight(window.innerHeight);
    read();
    window.addEventListener("resize", read);
    return () => window.removeEventListener("resize", read);
  }, []);
  useEffect(() => {
    const articles = Array.from(document.querySelectorAll<HTMLElement>("[data-release]"));
    if (!viewportHeight || !articles.length || typeof IntersectionObserver === "undefined") return;
    const top = Math.round(viewportHeight * 0.3);
    const bottom = Math.max(0, viewportHeight - top - 1);
    const observer = new IntersectionObserver(
      (entries) => {
        const hit = entries.find((e) => e.isIntersecting);
        const version = hit?.target.getAttribute("data-release");
        if (version) setActive(version);
      },
      { rootMargin: `-${top}px 0px -${bottom}px 0px` },
    );
    articles.forEach((a) => observer.observe(a));
    return () => observer.disconnect();
  }, [releases, viewportHeight]);

  function pick(version: string) {
    if (loaded.has(version)) {
      goTo(version, { updateUrl: true });
      return;
    }
    // Not on the page yet: open its page, which renders every release down to it. A version the filter hides opens
    // without the filter.
    router.push(matches.has(version) ? updatesPath(version, type) : updatesPath(version), { scroll: false });
  }

  // A filter change keeps the reader's place: always `/updates?type=…`, never a version page (which would scroll
  // back to that version and flash it).
  function setType(next: ChangeType | undefined) {
    router.replace(updatesPath(undefined, next), { scroll: false });
  }

  function showOlder() {
    const last = releases[releases.length - 1];
    if (!last) return;
    setLoadError(null);
    startLoading(async () => {
      try {
        const next = await loadOlderReleases({ afterVersion: last.version, afterDate: last.releaseDate, type });
        setReleases((current) => [...current, ...next.releases.filter((r) => !current.some((c) => c.version === r.version))]);
        setHasMore(next.hasMore);
      } catch {
        setLoadError(olderFailure());
      }
    });
  }

  return (
    <AnnounceContext.Provider value={announce}>
      <div className="flex flex-col gap-6 md:flex-row md:items-start md:gap-14">
        <VersionRail all={all} active={active} loaded={loaded} matches={matches} type={type} onPick={pick} />
        <div className="flex min-w-0 flex-1 flex-col gap-8">
          {showTypeFilter && types.length > 1 ? <TypeFilter types={types} type={type} onChange={setType} /> : null}
          {releases.length ? (
            <div className="flex flex-col gap-8 md:gap-12">
              {releases.map((r) => (
                <ReleaseEntry key={r.version} release={r} flash={flash === r.version} />
              ))}
            </div>
          ) : (
            <div className="flex flex-col items-start gap-3 rounded-xl border border-border bg-surface-raised p-6">
              <p className="text-[16px] leading-6">{type ? `No ${CHANGE_TYPE_LABELS[type]} changes yet.` : "No releases yet."}</p>
              {type ? (
                <button type="button" onClick={() => setType(undefined)} className={`text-[15px] font-semibold text-accent-text underline underline-offset-4 ${FOCUS}`}>
                  Show all changes
                </button>
              ) : null}
            </div>
          )}
          {loadError ? (
            <div className="border-t border-border pt-8">
              <LoadError widget="older releases" failure={loadError} onRetry={showOlder} retrying={loading} variant="compact" />
            </div>
          ) : hasMore || loading ? (
            <ShowOlder loading={loading} onClick={showOlder} />
          ) : null}
        </div>
      </div>
      <ToastHost controller={toast} />
    </AnnounceContext.Provider>
  );
}

const CHIP = `inline-flex h-11 items-center rounded-full border px-4 text-[14px] font-semibold md:h-9 ${FOCUS}`;

function TypeFilter({ types, type, onChange }: { types: ChangeType[]; type?: ChangeType; onChange: (t: ChangeType | undefined) => void }) {
  const options: { value: ChangeType | undefined; label: string }[] = [{ value: undefined, label: "All" }, ...types.map((t) => ({ value: t, label: CHANGE_TYPE_LABELS[t] }))];
  return (
    <div>
      <div role="group" aria-label="Show changes of type" className="hidden flex-wrap gap-2 md:flex">
        {options.map((o) => {
          const on = o.value === type;
          return (
            <button
              key={o.label}
              type="button"
              aria-pressed={on}
              onClick={() => onChange(o.value)}
              className={cn(CHIP, on ? "border-transparent bg-accent-fill text-on-accent" : "border-border bg-surface-raised text-primary hover:border-border-strong")}
            >
              {o.label}
            </button>
          );
        })}
      </div>
      <label className="flex flex-col gap-1.5 md:hidden">
        <span className="text-[13px] font-semibold text-secondary">Show changes</span>
        <select
          value={type ?? ""}
          onChange={(e) => onChange((e.target.value || undefined) as ChangeType | undefined)}
          className={`h-11 rounded-[10px] border border-border bg-surface-raised px-3 text-[15px] text-primary ${FOCUS}`}
        >
          {options.map((o) => (
            <option key={o.label} value={o.value ?? ""}>
              {o.label}
            </option>
          ))}
        </select>
      </label>
    </div>
  );
}

type RailProps = {
  all: ReleaseStub[];
  active?: string;
  loaded: Set<string>;
  matches: Set<string>;
  type?: ChangeType;
  onPick: (version: string) => void;
};

/**
 * The version rail. From 768 px a sticky column (160 px, 200 px from 1100 px); below, a sticky strip of chips that
 * scrolls sideways. With a type filter on, versions that have rows of that type are strong (primary text) and the rest
 * stay secondary (a dashed chip on phones), both AA; a hidden version opens without the filter. No opacity: it would
 * take the link text below 4.5:1.
 */
function VersionRail({ all, active, loaded, matches, type, onPick }: RailProps) {
  const stripRef = useRef<HTMLUListElement>(null);
  useEffect(() => {
    const chip = stripRef.current?.querySelector<HTMLElement>('[aria-current="true"]');
    chip?.scrollIntoView({ block: "nearest", inline: "nearest" });
  }, [active]);

  const href = (v: string) => (matches.has(v) ? updatesPath(v, type) : updatesPath(v));
  const click = (v: string) => (e: React.MouseEvent) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return;
    e.preventDefault();
    onPick(v);
  };
  const label = (v: string) => (type ? `${v}, no ${CHANGE_TYPE_LABELS[type]} changes` : v);

  return (
    <>
      <nav aria-label="Versions" className="sticky top-6 hidden w-[160px] flex-none border-r border-border md:block min-[1100px]:w-[200px]">
        <ul className="flex max-h-[calc(100vh-48px)] flex-col overflow-y-auto py-1">
          {all.map((r) => {
            const on = r.version === active;
            const dim = !matches.has(r.version);
            return (
              <li key={r.version}>
                <a
                  href={href(r.version)}
                  onClick={click(r.version)}
                  aria-current={on ? "true" : undefined}
                  aria-label={dim ? label(r.version) : undefined}
                  data-loaded={loaded.has(r.version) ? "" : undefined}
                  className={cn(
                    "flex min-h-11 items-center justify-between gap-2 px-3 text-[15px] leading-5 md:min-h-9",
                    FOCUS,
                    on
                      ? "bg-accent-subtle font-semibold text-primary shadow-[inset_-2px_0_0_var(--accent-fill)]"
                      : type && !dim
                        ? "font-semibold text-primary"
                        : "text-secondary hover:text-primary",
                  )}
                >
                  <span>{r.version}</span>
                </a>
              </li>
            );
          })}
        </ul>
      </nav>
      <nav aria-label="Versions" className="sticky top-0 z-20 -mx-5 border-b border-border bg-surface px-5 py-2 md:hidden">
        <ul ref={stripRef} className="flex gap-2 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          {all.map((r) => {
            const on = r.version === active;
            const dim = !matches.has(r.version);
            return (
              <li key={r.version} className="flex-none">
                <a
                  href={href(r.version)}
                  onClick={click(r.version)}
                  aria-current={on ? "true" : undefined}
                  aria-label={dim ? label(r.version) : undefined}
                  className={cn(
                    CHIP,
                    on ? "border-transparent bg-accent-subtle text-primary" : type && !dim ? "border-border-strong text-primary" : "border-border text-secondary",
                    type && dim && "border-dashed",
                  )}
                >
                  {r.version}
                </a>
              </li>
            );
          })}
        </ul>
      </nav>
    </>
  );
}

function ShowOlder({ loading, onClick }: { loading: boolean; onClick: () => void }) {
  return (
    <div className="flex flex-col items-start gap-4 border-t border-border pt-8">
      {loading ? (
        <div aria-hidden="true" className="flex w-full max-w-[680px] flex-col gap-3">
          <div className="h-8 w-24 animate-pulse rounded-md bg-surface-sunken motion-reduce:animate-none" />
          <div className="h-5 w-3/4 animate-pulse rounded-md bg-surface-sunken motion-reduce:animate-none" />
          <div className="h-5 w-2/3 animate-pulse rounded-md bg-surface-sunken motion-reduce:animate-none" />
        </div>
      ) : null}
      <button
        type="button"
        onClick={onClick}
        disabled={loading}
        className={`inline-flex h-11 items-center rounded-full border border-border-strong bg-surface-raised px-5 text-[15px] font-semibold text-primary hover:bg-surface-sunken disabled:opacity-60 ${FOCUS}`}
      >
        {loading ? "Loading…" : "Show older releases"}
      </button>
    </div>
  );
}
