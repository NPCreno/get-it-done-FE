"use client";
import { useMemo, useState } from "react";
import { Folder, ListChecks, Paperclip, Repeat, Trash2 } from "lucide-react";
import LoadError, { useRecoveryFocus } from "@/app/components/LoadError";
import LoadingPage from "@/app/components/loader";
import { PAGE_IN_CLASS } from "@/app/components/loaderClasses";
import ToastHost from "@/app/components/ToastHost";
import { Button } from "@/app/components/ui/button";
import { EmptyState } from "@/app/components/ui/display";
import { ConfirmDialog } from "@/app/components/ui/overlay";
import type { TrashItem, TrashKind } from "@/app/contracts/trash";
import { useToastController } from "@/hooks/useToastController";
import { useFirstLoad, usePageIn, usePresence } from "@/hooks/usePresence";
import { isUserFacing } from "@/lib/apiClient";
import { loadStateOf } from "@/lib/query/loadState";
import { useDeleteTrashForever, useRestoreTrash, useTrash } from "@/lib/query/trash";
import { settled } from "@/lib/query/unwrap";
import { TRASH_COPY as COPY, trashDetail, trashKindLabel, trashWhen } from "@/lib/trash";

const TITLE = "font-head [font-weight:var(--w-head)] text-[28px] leading-[34px] tracking-[-.015em] md:text-[34px] md:leading-10";

const ICON: Record<TrashKind, React.ReactNode> = {
  task: <ListChecks strokeWidth={2} />,
  series: <Repeat strokeWidth={2} />,
  project: <Folder strokeWidth={2} />,
  file: <Paperclip strokeWidth={2} />,
};

/**
 * FEAT-21 `/trash`: my deleted tasks, repeating tasks and projects, newest first. Restore puts it back (a task
 * whose project is still in the trash gets the BE's "restore the project first"); Delete forever asks first.
 * Items go for good 30 days after the delete (the BE's purge).
 */
export default function TrashView() {
  const toast = useToastController();
  const query = useTrash();
  const restore = useRestoreTrash();
  const remove = useDeleteTrashForever();
  const [busy, setBusy] = useState<string | null>(null);
  const [confirm, setConfirm] = useState<TrashItem | null>(null);

  const state = loadStateOf(
    { status: query.status, data: query.data?.items, error: query.error, isPlaceholderData: query.isPlaceholderData },
    (d) => d.length === 0
  );
  const regionRef = useRecoveryFocus<HTMLDivElement>(state.status);
  const firstLoad = useFirstLoad(state.status === "loading");
  const loader = usePresence(firstLoad);
  const pageIn = usePageIn(loader.leaving);
  // One clock per data update, so every row reads the same "now".
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const now = useMemo(() => new Date(), [query.dataUpdatedAt]);

  const onRestore = async (item: TrashItem) => {
    setBusy(item.id);
    const r = await settled(restore.mutateAsync(item.id));
    setBusy(null);
    if (r.ok) toast.success(COPY.restored, `${item.title} is back.`);
    else if (isUserFacing(r.failure)) toast.failure(r.failure);
  };
  const onDeleteForever = async () => {
    const item = confirm;
    setConfirm(null);
    if (!item) return;
    setBusy(item.id);
    const r = await settled(remove.mutateAsync(item.id));
    setBusy(null);
    if (r.ok) toast.success(COPY.deleted, `${item.title} is gone.`);
    else if (isUserFacing(r.failure)) toast.failure(r.failure);
  };
  const retry = () => void query.refetch();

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

        <div ref={regionRef} tabIndex={-1} className="flex flex-col gap-6 outline-none">
          {state.status === "loading" && !firstLoad && <LoadingPage variant="inline" />}
          {state.status === "error" && (
            <LoadError widget="your trash" failure={state.failure} onRetry={retry} retrying={query.isFetching} />
          )}
          {state.status === "ready" && state.refreshFailure && (
            <LoadError variant="compact" widget="your trash" failure={state.refreshFailure} onRetry={retry} retrying={query.isFetching} />
          )}
          {state.status === "empty" && (
            <EmptyState icon={<Trash2 strokeWidth={2} />} title={COPY.emptyTitle} body={COPY.emptyBody} />
          )}
          {state.status === "ready" && (
            <ul className="m-0 list-none rounded-[14px] border border-border bg-surface-raised p-0" aria-label={COPY.title}>
              {state.data.map((item) => (
                <li
                  key={item.id}
                  className="flex flex-col gap-3 border-b border-border px-4 py-3.5 last:border-b-0 sm:flex-row sm:items-center sm:gap-4"
                >
                  <div className="flex min-w-0 flex-1 items-start gap-3">
                    <span aria-hidden="true" className="mt-0.5 grid size-9 shrink-0 place-items-center rounded-full bg-surface-sunken text-secondary [&_svg]:size-4">
                      {ICON[item.kind]}
                    </span>
                    <div className="flex min-w-0 flex-col gap-0.5">
                      <span className="break-words font-bold text-primary">
                        <span className="sr-only">{trashKindLabel(item.kind)}: </span>
                        {item.title}
                      </span>
                      <span className="text-sm leading-5 text-secondary">{trashDetail(item)}</span>
                      <span className="text-sm leading-5 text-secondary">{trashWhen(item, now)}</span>
                    </div>
                  </div>
                  <div className="flex shrink-0 gap-2 pl-12 sm:pl-0">
                    <Button
                      variant="secondary"
                      size="sm"
                      disabled={busy === item.id}
                      onClick={() => void onRestore(item)}
                      aria-label={`${COPY.restore} ${item.title}`}
                    >
                      {COPY.restore}
                    </Button>
                    <Button
                      variant="ghost"
                      size="sm"
                      className="text-th-danger-t"
                      disabled={busy === item.id}
                      onClick={() => setConfirm(item)}
                      aria-label={`${COPY.deleteForever} ${item.title}`}
                    >
                      {COPY.deleteForever}
                    </Button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>

      {loader.mounted && <LoadingPage leaving={loader.leaving} />}

      <ConfirmDialog
        open={confirm !== null}
        onOpenChange={(o) => !o && setConfirm(null)}
        title={COPY.confirmTitle}
        body={COPY.confirmBody}
        subject={confirm ? { kind: trashKindLabel(confirm.kind), name: confirm.title } : undefined}
        confirmLabel={COPY.deleteForever}
        pending={remove.isPending}
        onConfirm={() => void onDeleteForever()}
      />
    </>
  );
}
