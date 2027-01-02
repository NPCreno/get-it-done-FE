"use client";
import * as React from "react";
import { useRouter } from "next/navigation";
import { FileText, Folder, Loader2, Search, SquareCheck, Tag } from "lucide-react";
import { Dialog as Root, DialogContent, DialogDescription, DialogTitle } from "@/app/components/shadcn/dialog";
import { Button } from "@/app/components/ui/button";
import { LAYER } from "@/app/components/ui/layers";
import { useTags } from "@/lib/query/tags";
import { useGlobalSearch } from "@/lib/query/search";
import { claim, isCovered, useKeyText, useKeys } from "@/lib/shortcutStore";
import { ariaKey } from "@/lib/shortcuts";
import { cn } from "@/lib/utils";
import {
  GROUP_LABELS,
  SEARCH_PAGES,
  SEARCH_RULES,
  buildItems,
  isAlwaysSearch,
  isOpenShortcut,
  moveIndex,
  normalizeQuery,
  shortcutHint,
  type SearchGroup,
  type SearchItem,
} from "./searchModel";
import { SEARCH_COPY } from "./searchCopy";

const LIST_ID = "global-search-results";
const optionId = (key: string) => `global-search-opt-${key.replace(/[^A-Za-z0-9_-]/g, "_")}`;

const GROUP_ICONS: Record<SearchGroup, React.ReactNode> = {
  pages: <FileText aria-hidden="true" className="size-4" strokeWidth={2} />,
  projects: <Folder aria-hidden="true" className="size-4" strokeWidth={2} />,
  tags: <Tag aria-hidden="true" className="size-4" strokeWidth={2} />,
  tasks: <SquareCheck aria-hidden="true" className="size-4" strokeWidth={2} />,
};

const ALL_PAGES: SearchItem[] = SEARCH_PAGES.map((p) => ({
  key: `page:${p.href}`,
  group: "pages",
  label: p.label,
  detail: null,
  href: p.href,
}));

/**
 * FEAT-20: one search from every signed-in page. The top bar's Search button, Ctrl/Cmd+K or "/" (outside a field)
 * opens a palette: pages match on the device, projects and tasks come from `GET /search` (mine and shared). Arrow
 * keys move the highlight, Enter opens it, Esc closes (Radix).
 */
export default function GlobalSearch() {
  const router = useRouter();
  const [open, setOpen] = React.useState(false);
  const [raw, setRaw] = React.useState("");
  const [active, setActive] = React.useState(0);
  const [hint, setHint] = React.useState("Ctrl K");
  const inputRef = React.useRef<HTMLInputElement>(null);
  const { keys, shortcuts } = useKeys();
  const ownKey = useKeyText("search");
  const { query, q, enabled } = useGlobalSearch(open ? raw : "");

  React.useEffect(() => {
    setHint(shortcutHint(navigator.platform || navigator.userAgent));
    const onKey = (e: KeyboardEvent) => {
      if (e.defaultPrevented || !isOpenShortcut(e)) return;
      if (isAlwaysSearch(e)) e.preventDefault();
      else if (isCovered()) return;
      else claim(e, "search");
      setOpen(true);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const { tags } = useTags();
  const typed = normalizeQuery(raw);
  const searching = typed.length >= SEARCH_RULES.queryMin;
  const items = React.useMemo(
    () => (searching ? buildItems(typed, enabled ? query.data : undefined, tags) : ALL_PAGES),
    [searching, typed, enabled, query.data, tags]
  );
  // A new list starts at its first row.
  React.useEffect(() => setActive(items.length ? 0 : -1), [items]);
  // Keep the highlighted row in view.
  React.useEffect(() => {
    if (active < 0 || !items[active]) return;
    document.getElementById(optionId(items[active].key))?.scrollIntoView?.({ block: "nearest" });
  }, [active, items]);

  const onOpenChange = (next: boolean) => {
    setOpen(next);
    if (!next) setRaw("");
  };

  const go = (item: SearchItem | undefined) => {
    if (!item) return;
    onOpenChange(false);
    router.push(item.href);
  };

  const onKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      setActive((i) => moveIndex(i, e.key === "ArrowDown" ? 1 : -1, items.length));
    } else if (e.key === "Enter") {
      e.preventDefault();
      go(items[active]);
    }
  };

  // Waiting for this query's answer (typing pause or request); the last answer stays on screen meanwhile.
  const pending = searching && (q !== typed || (enabled && query.isFetching));
  const failed = searching && query.isError && !query.data;
  const empty = searching && !pending && !failed && items.length === 0;

  const groups = (["pages", "projects", "tags", "tasks"] as SearchGroup[])
    .map((g) => ({ group: g, rows: items.map((it, index) => ({ it, index })).filter((r) => r.it.group === g) }))
    .filter((g) => g.rows.length > 0);

  return (
    <>
      <Button
        variant="ghost"
        size="icon"
        className="desk:w-auto desk:gap-2 desk:px-3"
        aria-label={SEARCH_COPY.open}
        data-key="search"
        aria-keyshortcuts={`Control+K Meta+K${shortcuts.single && keys.search ? ` ${ariaKey(keys.search)}` : ""}`}
        onClick={() => setOpen(true)}
      >
        <Search aria-hidden="true" strokeWidth={2} />
        <span aria-hidden="true" className="hidden font-body text-sm text-secondary desk:inline">
          {SEARCH_COPY.button}
        </span>
        <kbd aria-hidden="true" className="hidden rounded-[6px] border border-border px-1.5 font-body text-xs leading-5 text-secondary desk:inline">
          {ownKey ?? hint}
        </kbd>
      </Button>

      <Root open={open} onOpenChange={onOpenChange}>
        <DialogContent
          overlayClassName={cn(
            "fixed inset-0 flex items-start justify-center bg-scrim p-4 pt-[12vh]",
            LAYER.dialog,
            "data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=open]:fade-in-0 data-[state=closed]:fade-out-0 duration-base"
          )}
          onOpenAutoFocus={(e) => {
            e.preventDefault();
            inputRef.current?.focus();
          }}
          className="flex max-h-[76dvh] w-full max-w-xl flex-col overflow-hidden rounded-card border border-border bg-surface-raised text-primary shadow-overlay"
        >
          <DialogTitle className="sr-only">{SEARCH_COPY.title}</DialogTitle>
          <DialogDescription className="sr-only">{SEARCH_COPY.description}</DialogDescription>
          <div className="flex items-center gap-3 border-b border-border px-4">
            {pending ? (
              <Loader2 aria-hidden="true" className="size-5 shrink-0 animate-spin text-secondary motion-reduce:animate-none" />
            ) : (
              <Search aria-hidden="true" className="size-5 shrink-0 text-secondary" strokeWidth={2} />
            )}
            <input
              ref={inputRef}
              type="search"
              role="combobox"
              aria-expanded={items.length > 0}
              aria-controls={LIST_ID}
              aria-autocomplete="list"
              aria-activedescendant={active >= 0 && items[active] ? optionId(items[active].key) : undefined}
              aria-label={SEARCH_COPY.title}
              placeholder={SEARCH_COPY.placeholder}
              maxLength={SEARCH_RULES.queryMax}
              autoComplete="off"
              spellCheck={false}
              value={raw}
              onChange={(e) => setRaw(e.target.value)}
              onKeyDown={onKeyDown}
              className="h-14 min-w-0 flex-1 bg-transparent font-body text-base text-primary placeholder:text-secondary focus:outline-none [&::-webkit-search-cancel-button]:hidden"
            />
          </div>

          <div className="min-h-0 overflow-y-auto p-2">
            <p aria-live="polite" className={cn("px-3 py-2 font-body text-sm text-secondary", !(failed || empty || !searching) && "sr-only")}>
              {failed
                ? SEARCH_COPY.failed
                : empty
                  ? SEARCH_COPY.empty(typed)
                  : !searching
                    ? SEARCH_COPY.idle
                    : pending
                      ? SEARCH_COPY.searching
                      : SEARCH_COPY.count(items.length)}
            </p>
            <div id={LIST_ID} role="listbox" aria-label={SEARCH_COPY.results}>
              {groups.map(({ group, rows }) => (
                <div key={group} role="group" aria-labelledby={`global-search-group-${group}`} className="pb-1">
                  <div id={`global-search-group-${group}`} className="px-3 pb-1 pt-2 font-body text-xs font-bold uppercase tracking-[.06em] text-secondary">
                    {GROUP_LABELS[group]}
                  </div>
                  {rows.map(({ it, index }) => (
                    <div
                      key={it.key}
                      id={optionId(it.key)}
                      role="option"
                      aria-selected={index === active}
                      tabIndex={-1}
                      onMouseMove={() => setActive(index)}
                      onMouseDown={(e) => e.preventDefault()}
                      onClick={() => go(it)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter") go(it);
                      }}
                      className={cn(
                        "flex min-h-11 cursor-pointer items-center gap-3 rounded-control px-3 py-2",
                        index === active ? "bg-surface-sunken" : undefined
                      )}
                    >
                      {it.color ? (
                        <span aria-hidden="true" className="size-2.5 shrink-0 rounded-full" style={{ backgroundColor: it.color }} />
                      ) : (
                        <span className="shrink-0 text-secondary">{GROUP_ICONS[it.group]}</span>
                      )}
                      <span className="min-w-0 flex-1">
                        <span className={cn("block truncate font-body text-base leading-6", it.done && "text-secondary line-through")}>
                          {it.label}
                        </span>
                        {it.detail ? <span className="block truncate font-body text-sm leading-5 text-secondary">{it.detail}</span> : null}
                      </span>
                    </div>
                  ))}
                </div>
              ))}
            </div>
          </div>
        </DialogContent>
      </Root>
    </>
  );
}
