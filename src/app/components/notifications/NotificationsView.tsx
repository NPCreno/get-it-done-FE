"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Bell, CheckCheck } from "lucide-react";
import LoadError, { useRecoveryFocus } from "@/app/components/LoadError";
import LoadingPage from "@/app/components/loader";
import { PAGE_IN_CLASS } from "@/app/components/loaderClasses";
import ToastHost from "@/app/components/ToastHost";
import { Button } from "@/app/components/ui/button";
import { Tabs } from "@/app/components/ui/controls";
import { EmptyState } from "@/app/components/ui/display";
import { ConfirmDialog } from "@/app/components/ui/overlay";
import type { Notification } from "@/app/contracts/responses";
import { useToastController } from "@/hooks/useToastController";
import { useFirstLoad, usePageIn, usePresence } from "@/hooks/usePresence";
import { useHydrated } from "@/hooks/useHydrated";
import { isUserFacing } from "@/lib/apiClient";
import { loadStateOf } from "@/lib/query/loadState";
import {
  useClearNotifications,
  useMarkAllNotificationsRead,
  useMarkNotificationRead,
  useNotifications,
  useUnreadCount,
} from "@/lib/query/notifications";
import { settled } from "@/lib/query/unwrap";
import NotificationRow from "./NotificationRow";
import {
  NOTIFICATIONS_COPY as COPY,
  filterFromParam,
  groupNotifications,
  notificationTabs,
  notificationsHref,
} from "./notificationCopy";

const TITLE = "font-head [font-weight:var(--w-head)] text-[28px] leading-[34px] tracking-[-.015em] md:text-[34px] md:leading-10";
const DAY_H = "font-btn [font-weight:var(--w-btn)] text-sm leading-5 text-secondary";

/**
 * Board 10 (plan 55-R4b §1). The tab lives in the URL (`?tab=unread`) and is the API's `filter`. Rows group by
 * local day; scrolling to the end loads the next page (today's cursor). `/notifications` renders inside the signed-in layout (`MainLayout`).
 */
export default function NotificationsView({ clock = () => new Date() }: {
  /** The dev board preview pins "today" to the board's Wednesday; the app uses the real clock. */
  clock?: () => Date;
} = {}) {
  const toast = useToastController();
  const router = useRouter();
  const params = useSearchParams();
  const filter = filterFromParam(params?.get("tab"));

  const query = useNotifications(filter);
  // The shell's unread count can fill this list's cache before this Suspense boundary hydrates; until hydration
  // ends, render what the server rendered (loading, no count).
  const hydrated = useHydrated();
  const liveUnread = useUnreadCount();
  const unread = hydrated ? liveUnread : 0;
  const markRead = useMarkNotificationRead();
  const markAll = useMarkAllNotificationsRead();
  const clearAll = useClearNotifications();
  const [confirmClear, setConfirmClear] = useState(false);

  const items: Notification[] = useMemo(() => query.data?.pages.flatMap((p) => p.items) ?? [], [query.data]);
  const state = loadStateOf(
    hydrated
      ? { status: query.status, data: query.data ? items : undefined, error: query.error, isPlaceholderData: query.isPlaceholderData }
      : { status: "pending" as const, data: undefined, error: null, isPlaceholderData: false },
    (d) => d.length === 0
  );
  const regionRef = useRecoveryFocus<HTMLDivElement>(state.status);
  // UX-04: the first load is the full-page overlay; a later "loading" (a tab with no data yet) is inline.
  const firstLoad = useFirstLoad(state.status === "loading");
  const loader = usePresence(firstLoad);
  const pageIn = usePageIn(loader.leaving);
  // One clock per data update, so every row reads the same "today".
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const now = useMemo(() => clock(), [query.dataUpdatedAt]);
  const groups = useMemo(() => groupNotifications(items, now), [items, now]);

  // Infinite scroll: the sentinel under the list loads the next page when it comes into view.
  const sentinel = useRef<HTMLDivElement>(null);
  const { hasNextPage, isFetchingNextPage, fetchNextPage } = query;
  useEffect(() => {
    const el = sentinel.current;
    if (!el || !hasNextPage || typeof IntersectionObserver === "undefined") return;
    const io = new IntersectionObserver((entries) => {
      if (entries.some((e) => e.isIntersecting) && !isFetchingNextPage) void fetchNextPage();
    }, { rootMargin: "200px" });
    io.observe(el);
    return () => io.disconnect();
  }, [hasNextPage, isFetchingNextPage, fetchNextPage, groups.length]);

  const setTab = (next: string) => {
    const f = filterFromParam(next);
    if (f !== filter) router.replace(notificationsHref(f), { scroll: false });
  };

  const report = (r: Awaited<ReturnType<typeof settled>>) => {
    if (!r.ok && isUserFacing(r.failure)) toast.failure(r.failure);
  };
  // A link row navigates on its own; marking read runs alongside (the mutation outlives the page).
  const onActivate = (n: Notification) => {
    if (n.read) return;
    void settled(markRead.mutateAsync(n.notif_id)).then(report);
  };
  const onMarkAll = async () => report(await settled(markAll.mutateAsync(undefined)));
  const onClear = async () => {
    setConfirmClear(false);
    report(await settled(clearAll.mutateAsync(undefined)));
  };

  const retry = () => void query.refetch();
  const hasAny = state.status === "ready";

  return (
    <>
      <ToastHost controller={toast} />
      <div
        className={`mx-auto flex w-full max-w-[760px] flex-col gap-6 font-body text-base leading-6 ${pageIn.active ? PAGE_IN_CLASS : ""}`}
        onAnimationEnd={pageIn.onAnimationEnd}
      >
        <div className="flex flex-col gap-1.5">
          <h1 className={TITLE}>{COPY.title}</h1>
          <p className="text-secondary">{COPY.subtitle}</p>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3">
          <Tabs
            items={notificationTabs(unread)}
            value={filter}
            onValueChange={setTab}
            label={COPY.tabsLabel}
            tabClassName="px-3.5"
            idBase="notif-tab"
          />
          <Button
            variant="ghost"
            className="px-3 text-accent-text"
            disabled={unread === 0 || markAll.isPending}
            onClick={onMarkAll}
          >
            {COPY.markAll}
          </Button>
        </div>

        <div
          ref={regionRef}
          tabIndex={-1}
          role="tabpanel"
          aria-labelledby={`notif-tab-${filter}`}
          className="flex flex-col gap-6 outline-none"
        >
          {state.status === "loading" && !firstLoad && <LoadingPage variant="inline" />}

          {state.status === "error" && (
            <LoadError widget="your notifications" failure={state.failure} onRetry={retry} retrying={query.isFetching} />
          )}

          {state.status === "ready" && state.refreshFailure && (
            <LoadError
              variant="compact"
              widget="your notifications"
              failure={state.refreshFailure}
              onRetry={retry}
              retrying={query.isFetching}
            />
          )}

          {state.status === "empty" &&
            (filter === "unread" ? (
              <EmptyState icon={<CheckCheck strokeWidth={2} />} title={COPY.emptyUnread} />
            ) : (
              <EmptyState icon={<Bell strokeWidth={2} />} title={COPY.emptyAllTitle} body={COPY.emptyAllBody} />
            ))}

          {state.status === "ready" &&
            groups.map((g, i) => (
              <section key={g.name} className="flex flex-col gap-2" aria-labelledby={`notif-day-${i}`}>
                <h2 id={`notif-day-${i}`} className={DAY_H}>
                  {g.name}
                </h2>
                <ul className="m-0 list-none rounded-[14px] border border-border bg-surface-raised p-0">
                  {g.rows.map((r) => (
                    <li key={r.item.notif_id}>
                      <NotificationRow item={r.item} time={r.time} onActivate={onActivate} />
                    </li>
                  ))}
                </ul>
              </section>
            ))}

          {/* Kept, not drawn on board 10: under the list, so the toolbar stays as drawn at every width. */}
          {hasAny && !hasNextPage && (
            <div className="flex justify-end">
              <Button
                variant="ghost"
                className="px-3 text-secondary"
                disabled={clearAll.isPending}
                onClick={() => setConfirmClear(true)}
              >
                {COPY.clearAll}
              </Button>
            </div>
          )}

          {state.status === "ready" && hasNextPage && (
            <div ref={sentinel} className="flex justify-center">
              {isFetchingNextPage ? (
                <p role="status" className="text-sm leading-5 text-secondary">{COPY.more}</p>
              ) : (
                <Button variant="text" onClick={() => void fetchNextPage()}>
                  Load more
                </Button>
              )}
            </div>
          )}
        </div>
      </div>

      {/* After the page, outside its root (see DashboardView). */}
      {loader.mounted && <LoadingPage leaving={loader.leaving} />}

      <ConfirmDialog
        open={confirmClear}
        onOpenChange={setConfirmClear}
        title={COPY.clearTitle}
        body={COPY.clearBody}
        cancelLabel="Cancel"
        confirmLabel={COPY.clearAll}
        onConfirm={onClear}
        pending={clearAll.isPending}
      />
    </>
  );
}
