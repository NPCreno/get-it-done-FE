"use client";

import { usePathname, useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState, useTransition } from "react";
import { CHANGE_TYPE_LABELS } from "@/features/updates/labels";
import { releaseId, updatesPath } from "@/features/updates/select";
import type { ChangeType, Release, ReleaseStub } from "@/features/updates/types";
import { cn } from "@/lib/utils";
import { loadOlderReleases } from "../actions";
import { AnnounceContext, UpdatesAnnouncer } from "./CopyLinkButton";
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

/**
 * UPD-01 (handover §4–§8): everything on `/updates` that reacts to the reader: the type filter, the version rail and
 * its scroll-spy, "Show older releases", the deep-link scroll and flash, and the "Link copied" announcer. The page
 * keys it by type and focus version, so a filter change starts from the server's first render again.
 */
export function UpdatesBody({ initial, hasMore: initialHasMore, all, matching, types, type, focusVersion, showTypeFilter }: Props) {
  const router = useRouter();
  const pathname = usePathname();
  const [releases, setReleases] = useState(initial);
  const [hasMore, setHasMore] = useState(initialHasMore);
  const [loadError, setLoadError] = useState(false);
  const [loading, startLoading] = useTransition();
  const [active, setActive] = useState<string | undefined>(focusVersion ?? initial[0]?.version);
  const [flash, setFlash] = useState<string | undefined>();
  const [message, setMessage] = useState("");
  const messageTimer = useRef<ReturnType<typeof setTimeout>>(undefined);

  const announce = useCallback((text: string) => {
    clearTimeout(messageTimer.current);
    setMessage(text);
    messageTimer.current = setTimeout(() => setMessage(""), 1500);
  }, []);
  useEffect(() => () => clearTimeout(messageTimer.current), []);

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

  // Deep link (`/updates/1.8.0`): scroll to the release once, focus its title and flash its outline for 2 s.
  useEffect(() => {
    if (!focusVersion) return;
    if (goTo(focusVersion, { updateUrl: false })) {
      setFlash(focusVersion);
      const t = setTimeout(() => setFlash(undefined), 2000);
      return () => clearTimeout(t);
    }
    // Runs once per mount; the page remounts this component when the focus changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Scroll-spy: the release crossing the line 30% down the viewport is "in view".
  useEffect(() => {
    const articles = Array.from(document.querySelectorAll<HTMLElement>("[data-release]"));
    if (!articles.length || typeof IntersectionObserver === "undefined") return;
    const observer = new IntersectionObserver(
      (entries) => {
        const hit = entries.find((e) => e.isIntersecting);
        const version = hit?.target.getAttribute("data-release");
        if (version) setActive(version);
      },
      { rootMargin: "-30% 0px -69% 0px" },
    );
    articles.forEach((a) => observer.observe(a));
    return () => observer.disconnect();
  }, [releases]);

  function pick(version: string) {
    if (loaded.has(version)) {
      goTo(version, { updateUrl: true });
      return;
    }
    // Not on the page yet: open its page, which renders every release down to it. A version the filter hides opens
    // without the filter.
    router.push(matches.has(version) ? updatesPath(version, type) : updatesPath(version), { scroll: false });
  }

  function setType(next: ChangeType | undefined) {
    router.replace(next ? `${pathname}?type=${next}` : pathname, { scroll: false });
  }

  function showOlder() {
    const last = releases[releases.length - 1];
    if (!last) return;
    setLoadError(false);
    startLoading(async () => {
      try {
        const next = await loadOlderReleases({ afterVersion: last.version, type });
        setReleases((current) => [...current, ...next.releases.filter((r) => !current.some((c) => c.version === r.version))]);
        setHasMore(next.hasMore);
      } catch {
        setLoadError(true);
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
          {hasMore || loading || loadError ? <ShowOlder loading={loading} error={loadError} onClick={showOlder} /> : null}
        </div>
      </div>
      <UpdatesAnnouncer message={message} />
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
 * scrolls sideways. A version the type filter hides is greyed and opens without the filter.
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
                    on ? "bg-accent-subtle font-semibold text-primary shadow-[inset_-2px_0_0_var(--accent-fill)]" : "text-secondary hover:text-primary",
                    dim && "opacity-50",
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
                  className={cn(CHIP, on ? "border-transparent bg-accent-subtle text-primary" : "border-border text-secondary", dim && "opacity-50")}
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

function ShowOlder({ loading, error, onClick }: { loading: boolean; error: boolean; onClick: () => void }) {
  return (
    <div className="flex flex-col items-start gap-4 border-t border-border pt-8">
      {loading ? (
        <div aria-hidden="true" className="flex w-full max-w-[680px] flex-col gap-3">
          <div className="h-8 w-24 animate-pulse rounded-md bg-surface-sunken motion-reduce:animate-none" />
          <div className="h-5 w-3/4 animate-pulse rounded-md bg-surface-sunken motion-reduce:animate-none" />
          <div className="h-5 w-2/3 animate-pulse rounded-md bg-surface-sunken motion-reduce:animate-none" />
        </div>
      ) : null}
      {error ? (
        <p role="alert" className="text-[15px] leading-6">
          Older releases didn&apos;t load.
        </p>
      ) : null}
      <button
        type="button"
        onClick={onClick}
        disabled={loading}
        className={`inline-flex h-11 items-center rounded-full border border-border-strong bg-surface-raised px-5 text-[15px] font-semibold text-primary hover:bg-surface-sunken disabled:opacity-60 ${FOCUS}`}
      >
        {loading ? "Loading…" : error ? "Try again" : "Show older releases"}
      </button>
    </div>
  );
}
