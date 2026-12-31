"use client";
import { useRef, useState } from "react";
import Link from "next/link";
import { useDroppable } from "@dnd-kit/core";
import { SortableContext, verticalListSortingStrategy } from "@dnd-kit/sortable";
import { ChevronDown, ChevronRight, SlidersHorizontal, Plus, X } from "lucide-react";
import LoadError from "@/app/components/LoadError";
import { SelectGroup } from "@/app/components/bulk/SelectParts";
import { useSelect } from "@/app/components/bulk/useBulkSelect";
import { Button } from "@/app/components/ui/button";
import { Sheet } from "@/app/components/ui/overlay";
import { Popover, PopoverContent, PopoverTrigger } from "@/app/components/shadcn/popover";
import { PinGap, PinnedCount } from "@/app/components/stars/PinnedList";
import { useStarSlide } from "@/app/components/stars/useStarSlide";
import type { BoardFilters, ProjectTask } from "@/app/contracts/responses";
import type { useToastController } from "@/hooks/useToastController";
import {
  BOARD_COPY,
  DEFAULT_FILTER_SET,
  activeFilterCount,
  completedText,
  filterChips,
  openCountText,
  shownText,
  withoutChip,
  type BoardCtx,
  type BoardView,
} from "@/lib/boards";
import { pinnedView, starKeyOf } from "@/lib/stars";
import { cn } from "@/lib/utils";
import InlineQuickAdd from "@/app/components/quickAdd/InlineQuickAdd";
import { BoardCard, DoneCard, type CardActions } from "./BoardCard";
import { useListTags, type ListTagsApi } from "@/app/components/tags/TagFilter";
import { boardTagList } from "@/lib/tags";
import { BoardFiltersPanel } from "./BoardFiltersPanel";
import { DONE_SETTLE_MS } from "@/app/components/projects/projectPage";
import { FINISHED_MS, finishesNow } from "@/lib/repeating";
import { BoardRepeatBlock } from "./BoardRepeatBlock";

type ToastLike = ReturnType<typeof useToastController>;

export interface BoardMeta {
  project_id: string;
  title: string;
  shared: boolean;
}

export interface ColumnProps {
  board: BoardMeta;
  view: BoardView<ProjectTask> | null;
  /** Every task of the board, for the tag counts. */
  tasks: readonly ProjectTask[];
  loadFailure: Parameters<typeof LoadError>[0]["failure"] | null;
  onRetry: () => void;
  retrying: boolean;
  filters: BoardFilters;
  /** The saved filters have loaded: until then the controls are off (a change would overwrite them). */
  filtersReady: boolean;
  /** Loading the saved filters failed: the header offers a retry. */
  filtersFailed: boolean;
  onRetryFilters: () => void;
  onFilters: (next: BoardFilters) => void;
  /** An archived board: read-only (no adding, no dropping onto it). */
  archived: boolean;
  ctx: BoardCtx;
  phone: boolean;
  dragEnabledFor: (task: ProjectTask) => boolean;
  actionsFor: (task: ProjectTask) => CardActions;
  onTicked: (taskId: string, before: ProjectTask["status"], ms?: number) => void;
  toast: ToastLike;
}

const COLUMN_H = "font-heading text-base leading-[22px] text-primary [font-weight:var(--w-heading)]";

/**
 * One board (handover "column"): the header (title, "n open", the filter button), the filter chips with "n of
 * m shown" and Clear, "Add a task" in place, the open cards, and "Completed (n)" collapsed.
 */
export function BoardColumn(p: ColumnProps) {
  const { board, view, filters, ctx, phone } = p;
  const drop = useDroppable({ id: `col:${board.project_id}`, data: { boardId: board.project_id }, disabled: p.archived });
  // The person's open/closed choice for Completed; null follows the automatic state. Filtering that
  // leaves no open card but some completed ones opens it, or the column reads as empty.
  const [showDoneChoice, setShowDone] = useState<boolean | null>(null);
  const autoOpen = !!view?.filtered && view.open.length === 0 && view.done.length > 0;
  const showDone = showDoneChoice ?? autoOpen;
  // A new filter goes back to the automatic state.
  const tags = useListTags(boardTagList(board.project_id), p.tasks);
  const filterKey = JSON.stringify([filters.filters, tags.picked]);
  const [seenFilters, setSeenFilters] = useState(filterKey);
  if (seenFilters !== filterKey) {
    setSeenFilters(filterKey);
    setShowDone(null);
  }
  const [filterOpen, setFilterOpen] = useState(false);
  // FEAT-22: starred cards on top; past seven, "N starred · Show all".
  const [allPinned, setAllPinned] = useState(false);
  const bulk = useSelect();
  const pins = pinnedView(view?.open ?? [], allPinned || !!bulk?.on);
  const listRef = useRef<HTMLUListElement | null>(null);
  useStarSlide(listRef, starKeyOf(view?.open ?? []));
  const count = activeFilterCount(filters.filters) + tags.picked.tags.length;
  const chips = [
    ...filterChips(filters.filters).map((c) => ({
      label: c.label,
      remove: () => p.onFilters({ ...filters, filters: withoutChip(filters.filters, c.key) }),
    })),
    ...tags.tags
      .filter((t) => tags.picked.tags.includes(t.id))
      .map((t) => ({ label: `#${t.name}`, remove: () => tags.set({ ...tags.picked, tags: tags.picked.tags.filter((id) => id !== t.id) }) })),
  ];
  const headingId = `board-h-${board.project_id}`;
  const statusError = (m: string) => p.toast.error("Something Went Wrong", m);

  const filterLabel = phone ? (count ? `Filters · ${count}` : "Filters") : count ? `Filter ${board.title}, ${count} on` : `Filter ${board.title}`;
  const trigger = (
    <Button
      variant={count ? "secondary" : "ghost"}
      size={phone ? "sm" : "icon"}
      aria-label={phone ? undefined : filterLabel}
      disabled={!p.filtersReady}
      onClick={phone ? () => setFilterOpen(true) : undefined}
    >
      <SlidersHorizontal aria-hidden="true" strokeWidth={2} />
      {phone ? filterLabel : count ? <span className="sr-only">{count}</span> : null}
    </Button>
  );
  const panel = <BoardFiltersPanel boardTitle={board.title} value={filters} shared={board.shared} onChange={p.onFilters} disabled={!p.filtersReady} tags={tags} />;

  const card = (task: ProjectTask) => (
    <BoardCard
      key={task.task_id}
      task={task}
      boardId={board.project_id}
      ctx={ctx}
      shared={board.shared}
      dragEnabled={p.dragEnabledFor(task)}
      actions={p.actionsFor(task)}
      onTicked={p.onTicked}
      onStatusError={statusError}
    />
  );

  return (
    <section
      aria-labelledby={headingId}
      className={cn(
        "flex min-w-0 flex-col gap-3 rounded-card bg-surface-sunken p-3",
        phone ? "w-full" : "w-[300px] shrink-0",
        drop.isOver && "ring-2 ring-focus-ring"
      )}
    >
      <div className="flex items-center justify-between gap-2">
        <div className="flex min-w-0 flex-col">
          <h2 id={headingId} className={cn(COLUMN_H, "truncate")}>
            <Link href={`/projects/${board.project_id}`} className="hover:underline focus-visible:[outline-style:solid] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus-ring">
              {board.title}
            </Link>
          </h2>
          {view ? <span className="text-sm leading-5 text-secondary">{openCountText(view.openTotal, view.filtered ? view.open.length : undefined)}</span> : null}
          {p.filtersFailed ? (
            <span className="text-sm leading-5 text-secondary">
              {"Filters didn't load. "}
              <Button variant="text" onClick={p.onRetryFilters}>
                Retry
              </Button>
            </span>
          ) : null}
        </div>
        {bulk?.on && view ? (
          <SelectGroup
            api={bulk}
            rows={[...view.repeating, ...view.open].filter((t) => bulk.selectable(t.task_id))}
            name={board.title}
            short
            className="ml-auto"
          />
        ) : null}
        {phone ? (
          <>
            {trigger}
            <Sheet
              open={filterOpen}
              onOpenChange={setFilterOpen}
              side="right"
              label={`Filter ${board.title}`}
              closeLabel="Close filters"
              header={<span className={COLUMN_H}>{`Filter ${board.title}`}</span>}
              className="gap-4 overflow-y-auto"
            >
              {panel}
              <Button className="mt-auto" onClick={() => setFilterOpen(false)}>
                {`Show ${view ? view.shown : 0} tasks`}
              </Button>
            </Sheet>
          </>
        ) : (
          <Popover open={filterOpen} onOpenChange={setFilterOpen}>
            <PopoverTrigger asChild>{trigger}</PopoverTrigger>
            <PopoverContent
              align="end"
              aria-label={`Filter ${board.title}`}
              className="w-80 rounded-card border-border bg-surface-raised p-4 text-primary shadow-overlay"
            >
              <p className={cn(COLUMN_H, "mb-3")}>{`Filter ${board.title}`}</p>
              {panel}
            </PopoverContent>
          </Popover>
        )}
      </div>

      {view?.filtered && chips.length > 0 ? (
        <div className="flex flex-col gap-1.5">
          <ul className="flex flex-wrap gap-1.5" aria-label="Filters on">
            {chips.map((c) => (
              <li key={c.label}>
                <button
                  type="button"
                  aria-label={`Remove filter ${c.label}`}
                  onClick={c.remove}
                  className="inline-flex min-h-7 items-center gap-1 rounded-full bg-accent-subtle px-2.5 text-sm font-bold leading-5 text-accent-text focus-visible:[outline-style:solid] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus-ring"
                >
                  {c.label}
                  <X aria-hidden="true" strokeWidth={2} className="size-3.5" />
                </button>
              </li>
            ))}
          </ul>
          <div className="flex items-center justify-between text-sm leading-5 text-secondary">
            <span aria-live="polite">{shownText(view.shown, view.total)}</span>
            <Button variant="text" onClick={() => {
                if (tags.on) tags.clear();
                if (activeFilterCount(filters.filters)) p.onFilters({ ...filters, filters: DEFAULT_FILTER_SET });
              }}>
              {BOARD_COPY.clear}
            </Button>
          </div>
        </div>
      ) : null}

      {p.archived || bulk?.on ? null : <AddTask projectId={board.project_id} title={board.title} toast={p.toast} tagFilter={tags} />}

      {p.loadFailure ? (
        <LoadError widget={`${board.title}'s tasks`} failure={p.loadFailure} onRetry={p.onRetry} retrying={p.retrying} variant="compact" />
      ) : view ? (
        <>
          <BoardRepeatBlock
            boardId={board.project_id}
            boardTitle={board.title}
            rows={view.repeating}
            all={view.repeatingAll}
            filtered={view.filtered}
            phone={phone}
            toast={p.toast}
            actionsFor={p.actionsFor}
            onTicked={(t) => finishesNow(t) && p.onTicked(t.task_id, t.status, DONE_SETTLE_MS + FINISHED_MS)}
          />
          <SortableContext id={board.project_id} items={[...pins.starred, ...pins.rest].map((t) => t.task_id)} strategy={verticalListSortingStrategy}>
            <ul
              ref={(el) => {
                listRef.current = el;
                drop.setNodeRef(el);
              }}
              aria-label={`${board.title} tasks`}
              className="flex min-h-16 flex-col gap-2"
            >
              {[
                ...pins.starred.map(card),
                ...(pins.toggle && !bulk?.on
                  ? [
                      <PinnedCount
                        key="pinned-count"
                        total={pins.total}
                        toggle={pins.toggle}
                        expanded={allPinned}
                        onToggle={() => setAllPinned((v) => !v)}
                        className="flex min-h-11 items-center gap-2 px-1 text-sm leading-5 text-secondary"
                      />,
                    ]
                  : []),
                ...(pins.starred.length > 0 && pins.rest.length > 0
                  ? [<PinGap key="pin-gap" className="mx-1.5 border-t border-dashed border-border-strong" />]
                  : []),
                ...pins.rest.map(card),
              ]}
              {view.open.length === 0 ? (
                view.total === 0 ? (
                  <li className="flex flex-col gap-1 rounded-card border border-dashed border-border-strong p-4 text-sm leading-5">
                    <span className="font-bold text-primary">{BOARD_COPY.emptyTitle}</span>
                    <span className="text-secondary">{p.archived ? BOARD_COPY.emptyArchivedBody : BOARD_COPY.emptyBody}</span>
                  </li>
                ) : view.filtered && view.shown === 0 ? (
                  <li className="p-2 text-sm leading-5 text-secondary">{BOARD_COPY.noMatch}</li>
                ) : (
                  <li className="min-h-12 rounded-card border border-dashed border-border" aria-hidden="true" />
                )
              ) : null}
            </ul>
          </SortableContext>

          {view.done.length > 0 ? (
            <div className="flex flex-col gap-2">
              <Button
                variant="ghost"
                size="sm"
                className="self-start"
                aria-expanded={showDone}
                onClick={() => setShowDone(!showDone)}
              >
                {showDone ? <ChevronDown aria-hidden="true" strokeWidth={2} /> : <ChevronRight aria-hidden="true" strokeWidth={2} />}
                {completedText(view.done.length)}
              </Button>
              {showDone ? (
                <ul aria-label={`${board.title} completed tasks`} className="flex flex-col gap-2">
                  {view.done.map((task) => (
                    <DoneCard key={task.task_id} task={task} ctx={ctx} shared={board.shared} onStatusError={statusError} />
                  ))}
                </ul>
              ) : null}
            </div>
          ) : null}
        </>
      ) : (
        <div aria-hidden="true" className="h-24 animate-pulse rounded-card bg-surface-raised" />
      )}
    </section>
  );
}

/** "Add a task" in place: the button opens a field; Enter adds (and stays open), Esc cancels. FEAT-24: reads dates. */
function AddTask({ projectId, title, toast, tagFilter }: { projectId: string; title: string; toast: ToastLike; tagFilter: ListTagsApi }) {
  const [open, setOpen] = useState(false);
  const buttonRef = useRef<HTMLButtonElement>(null);
  if (!open) {
    return (
      <Button ref={buttonRef} variant="ghost" size="sm" className="self-start" onClick={() => setOpen(true)} aria-label={`${BOARD_COPY.addTask} to ${title}`}>
        <Plus aria-hidden="true" strokeWidth={2} />
        {BOARD_COPY.addTask}
      </Button>
    );
  }
  return (
    <InlineQuickAdd
      projectId={projectId}
      title={title}
      label={BOARD_COPY.newTask}
      placeholder={BOARD_COPY.newTask}
      hint={BOARD_COPY.addHint}
      focusOnOpen
      onCancel={() => {
        setOpen(false);
        setTimeout(() => buttonRef.current?.focus(), 0);
      }}
      onLeaveEmpty={() => setOpen(false)}
      toast={toast}
      tagFilter={tagFilter}
    />
  );
}
