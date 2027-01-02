"use client";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  DndContext,
  DragOverlay,
  PointerSensor,
  TouchSensor,
  closestCorners,
  useSensor,
  useSensors,
  type DragEndEvent,
  type DragStartEvent,
} from "@dnd-kit/core";
import dynamic from "next/dynamic";
import { Plus, Search } from "lucide-react";
import { SelectBar, SelectButton, SelectScope } from "@/app/components/bulk/SelectParts";
import { useBulkSelect } from "@/app/components/bulk/useBulkSelect";
import TaskEditorDialog from "@/app/components/tasks/TaskEditorDialog";
import TaskDeleteConfirm from "@/app/components/tasks/TaskDeleteConfirm";
import RecurringDeleteConfirm from "@/app/components/tasks/RecurringDeleteConfirm";
import { isRepeatRow, repeatDeleteCopy } from "@/lib/repeating";
import { TaskToastContext } from "@/app/components/tasks/useTaskDone";
import { useTaskDelete } from "@/app/components/tasks/useTaskDelete";
import { useTaskEditor } from "@/app/components/tasks/useTaskEditor";
import { DONE_SETTLE_MS } from "@/app/components/projects/projectPage";
import { rowsForTab, type ProjectTab } from "@/app/components/projects/projectCopy";
import { Button } from "@/app/components/ui/button";
import { Dialog } from "@/app/components/ui/overlay";
import { controlClasses, Input } from "@/app/components/ui/field";
import type { BoardFilters, ProjectTask, ProjectsOverview } from "@/app/contracts/responses";
import type { TaskStatus } from "@/app/contracts/enums";
import { useMediaQuery } from "@/hooks/useMediaQuery";
import { useNow } from "@/hooks/useNow";
import type { useToastController } from "@/hooks/useToastController";
import { isUserFacing } from "@/lib/apiClient";
import {
  BOARD_COPY,
  DEFAULT_BOARD_FILTERS,
  boardReadOnly,
  boardView,
  dropOnto,
  dropWithin,
  pinnedKeyboardSlots,
  landedPosition,
  moveAnnouncement,
  type BoardCtx,
  type MoveSlot,
} from "@/lib/boards";
import { loadStateOf } from "@/lib/query/loadState";
import { useAllBoardFilters, useBoardTasks, useMoveTask, useSaveBoardFilters } from "@/lib/query/boards";
import { useProjects, useSessionUserId } from "@/lib/query/queries";
import { settled } from "@/lib/query/unwrap";
import { useTagFilters } from "@/lib/query/tags";
import { boardTagList } from "@/lib/tags";
import { STAR_COPY, pinStarred } from "@/lib/stars";
import { browserTimeZone } from "@/lib/whenLabel";
import { useSharingEnabled } from "@/lib/sharing";
import { useKeyText } from "@/lib/shortcutStore";
import { cn } from "@/lib/utils";
import { BoardColumn, type BoardMeta } from "./BoardColumn";
import { CardFace, KEY_HINT_ID } from "./BoardCard";

/** FEAT-32: the lines between the cards, the + that draws one, and "Show links". */
const BoardLinks = dynamic(() => import("./BoardLinks"), { ssr: false });
const ShowLinksButton = dynamic(() => import("./BoardLinks").then((m) => m.ShowLinksButton), { ssr: false });

type Toast = ReturnType<typeof useToastController>;

/** Below this width the boards show one at a time, with a picker (handover "phone"). */
export const PHONE_QUERY = "(max-width: 899px)";

/** What BoardLinks marks: a linked card's chain, the others, and the card a line is being drawn to. */
const CHAIN =
  "[&_[data-task-id]]:transition-opacity [&_[data-chain=out]]:opacity-55 [&_[data-chain=in]]:[box-shadow:0_0_0_2px_var(--text-primary)] " +
  "[&_[data-link-target]]:[outline-style:dashed] [&_[data-link-target]]:outline-2 [&_[data-link-target]]:outline-border-strong [&_[data-link-target=ok]]:bg-accent-subtle";
const never = () => false;
const titleOf = (t: string | null | undefined) => t?.trim() || "Untitled project";

/** The open cards of a board in manual order, filters off (what keyboard moves and positions count). */
// BUG-10: a repeating row sits in the pinned block, not among the cards, so it is no move neighbour.
const manualOpen = (tasks: readonly ProjectTask[]) => tasks.filter((t) => t.status !== "Complete" && !t.repeat);

/**
 * A board's manual order and every card's Alt ↑ / Alt ↓ slot, worked out once per loaded task list (the query
 * keeps the same array until the tasks change), so typing in search doesn't redo it.
 */
const orderCache = new WeakMap<readonly ProjectTask[], { order: ProjectTask[]; slots: ReturnType<typeof pinnedKeyboardSlots> }>();
function boardOrder(tasks: readonly ProjectTask[]) {
  let hit = orderCache.get(tasks);
  if (!hit) {
    const order = pinStarred(manualOpen(tasks));
    hit = { order, slots: pinnedKeyboardSlots(order) };
    orderCache.set(tasks, hit);
  }
  return hit;
}

/**
 * FEAT-15b Boards (Bulletin phase 1): every project of the chosen tab is a column of cards, in the order the
 * server keeps. Cards move with the pointer (dnd-kit), with Alt ↑ / Alt ↓, or with "Move to board…" (M); a
 * move to another board is for the card's creator only. Each board keeps my own filters and sort.
 */
export default function BoardsView({
  data,
  tab,
  toast,
  onNewBoard,
}: {
  data: ProjectsOverview;
  tab: ProjectTab;
  toast: Toast;
  onNewBoard: () => void;
}) {
  const me = useSessionUserId() ?? "";
  const sharing = useSharingEnabled();
  const phone = useMediaQuery(PHONE_QUERY);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const editor = useTaskEditor(toast);
  const taskDelete = useTaskDelete(toast, editor, headingRef);
  const projects = useProjects();

  const boards: BoardMeta[] = useMemo(
    () => [
      ...rowsForTab(data.projects, tab).map((r) => ({ project_id: r.project_id, title: titleOf(r.title), shared: false })),
      ...rowsForTab(data.shared, tab).map((r) => ({ project_id: r.project_id, title: titleOf(r.title), shared: true })),
    ],
    [data, tab]
  );
  const ids = useMemo(() => boards.map((b) => b.project_id), [boards]);
  const taskQueries = useBoardTasks(ids);
  const filterQueries = useAllBoardFilters(ids);
  const saveFilters = useSaveBoardFilters();
  const move = useMoveTask();
  const tagFilterFor = useTagFilters();

  const [search, setSearch] = useState("");
  const [picked, setPicked] = useState<string | null>(null);
  const [announce, setAnnounce] = useState("");
  const [moveFor, setMoveFor] = useState<ProjectTask | null>(null);
  const [dragId, setDragId] = useState<string | null>(null);

  // A just-ticked card stays among the open ones for the done moment, then moves down to Completed.
  // It keeps the status it had before the tick for filtering.
  const [settling, setSettling] = useState<ReadonlyMap<string, TaskStatus>>(new Map());
  const timers = useRef(new Map<string, ReturnType<typeof setTimeout>>());
  useEffect(() => {
    const map = timers.current;
    return () => map.forEach((t) => clearTimeout(t));
  }, []);
  const hold = useCallback((taskId: string, before: TaskStatus, ms = DONE_SETTLE_MS) => {
    setSettling((s) => new Map(s).set(taskId, before));
    clearTimeout(timers.current.get(taskId));
    timers.current.set(
      taskId,
      setTimeout(() => {
        timers.current.delete(taskId);
        setSettling((s) => {
          const next = new Map(s);
          next.delete(taskId);
          return next;
        });
      }, ms)
    );
  }, []);

  // Archived boards are read-only: no moves into, out of or within them, and no adding.
  const archived = boardReadOnly(tab);
  const now = useNow();
  const ctx: BoardCtx = useMemo(() => ({ now, tz: browserTimeZone(), userId: me }), [now, me]);

  const columns = boards.map((board, i) => {
    const q = taskQueries[i];
    const state = q ? loadStateOf(q, never) : ({ status: "loading" } as const);
    const tasks = state.status === "ready" || state.status === "empty" ? state.data : null;
    const filters: BoardFilters = filterQueries[i]?.data ?? DEFAULT_BOARD_FILTERS;
    const shared = board.shared || !!tasks?.some((t) => t.assignee_id || (t.user_id && t.user_id !== me));
    let view = tasks ? boardView(tasks, filters, ctx, settling, tagFilterFor(boardTagList(board.project_id))) : null;
    const gq = search.trim().toLowerCase();
    if (view && gq) {
      const pass = (t: ProjectTask) => t.title.toLowerCase().includes(gq);
      const open = view.open.filter(pass);
      const done = view.done.filter(pass);
      const repeating = view.repeating.filter(pass);
      view = { ...view, open, done, repeating, shown: open.length + done.length + repeating.length, filtered: true };
    }
    const fq = filterQueries[i];
    const { order, slots } = tasks ? boardOrder(tasks) : { order: [], slots: new Map() as ReturnType<typeof pinnedKeyboardSlots> };
    return {
      board: { ...board, shared },
      tasks: tasks ?? [],
      order,
      slots,
      view,
      filters,
      filtersReady: !!fq?.data,
      filtersFailed: !!fq?.isError && !fq.data,
      retryFilters: () => void fq?.refetch(),
      failure: state.status === "error" ? state.failure : null,
      retry: () => void q?.refetch(),
      retrying: !!q?.isFetching,
    };
  });
  const byId = new Map(columns.map((c) => [c.board.project_id, c]));
  const shownColumns = phone ? columns.filter((c) => c.board.project_id === (picked && byId.has(picked) ? picked : ids[0])) : columns;

  const bulk = useBulkSelect({
    rows: shownColumns.flatMap((c) => (c.view ? [...c.view.repeating, ...c.view.open.filter((t) => t.status !== "Complete")] : [])),
    archived,
    toast,
  });

  const isCreator = (task: ProjectTask) => (task.user_id ? task.user_id === me : !byId.get(task.project_id)?.board.shared);

  const runMove = async (task: ProjectTask, toId: string, slot: MoveSlot) => {
    const to = byId.get(toId);
    if (!to || archived) return;
    const position = landedPosition(to.order.filter((t) => t.task_id !== task.task_id), slot);
    setAnnounce("");
    const result = await settled(move.mutateAsync({ task, toProjectId: toId, slot }));
    if (result.ok) {
      setAnnounce(moveAnnouncement(to.board.title, position));
    } else if (isUserFacing(result.failure)) {
      toast.failure(result.failure);
    }
  };

  const actionsFor = (task: ProjectTask) => {
    const col = byId.get(task.project_id);
    const manual = !archived && col?.filters.sort === "manual";
    const slot = manual ? col?.slots.get(task.task_id) : undefined;
    const up = slot?.up ?? null;
    const down = slot?.down ?? null;
    const keepFocus = () =>
      setTimeout(() => document.querySelector<HTMLElement>(`[data-task-id="${CSS.escape(task.task_id)}"]`)?.focus(), 0);
    return {
      onMoveUp: up ? () => void runMove(task, task.project_id, up).then(keepFocus) : null,
      onMoveDown: down ? () => void runMove(task, task.project_id, down).then(keepFocus) : null,
      onMoveTo: !archived && isCreator(task) && boards.length > 1 ? () => setMoveFor(task) : null,
      onEdit: () => editor.open({ mode: "update", task }),
      onDelete: () =>
        isRepeatRow(task)
          ? taskDelete.requestRecurringDelete(task.repeat.template_id, task.task_id, task.title, repeatDeleteCopy(task))
          : taskDelete.requestDelete(task.task_id, task.title),
    };
  };

  const dragEnabledFor = (task: ProjectTask) => !bulk.on && !phone && !archived && byId.get(task.project_id)?.filters.sort === "manual";

  const helpKey = useKeyText("help");
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 250, tolerance: 6 } })
  );
  const allTasks = new Map(columns.flatMap((c) => c.tasks.map((t) => [t.task_id, t] as const)));
  const dragTask = dragId ? allTasks.get(dragId) ?? null : null;

  const onDragStart = (e: DragStartEvent) => setDragId(String(e.active.id));
  const onDragEnd = (e: DragEndEvent) => {
    setDragId(null);
    const task = allTasks.get(String(e.active.id));
    const toId = e.over?.data.current?.boardId as string | undefined;
    if (!task || !e.over || !toId) return;
    if (archived) {
      setAnnounce("Archived boards can't change.");
      return;
    }
    const target = byId.get(toId);
    if (!target?.view) return;
    const drawn = target.view.open;
    const overCard = e.over.id !== `col:${toId}` ? String(e.over.id) : null;
    if (toId === task.project_id) {
      const drop = overCard ? dropWithin(drawn, task.task_id, overCard) : null;
      if (!drop) return;
      // FEAT-22: the pinned block keeps its place, so a card can't be dragged across its edge.
      if ("edge" in drop) setAnnounce(STAR_COPY.boardEdge);
      else void runMove(task, toId, drop.slot);
      return;
    }
    if (!isCreator(task)) {
      setAnnounce("Only the person who made this task can move it to another board.");
      return;
    }
    if (target.filters.sort !== "manual") {
      void runMove(task, toId, {});
      return;
    }
    void runMove(task, toId, dropOnto(drawn, task, overCard));
  };

  const saveFor = (projectId: string) => (value: BoardFilters) => {
    void settled(saveFilters.mutateAsync({ projectId, value })).then((r) => {
      if (!r.ok && isUserFacing(r.failure)) toast.failure(r.failure);
    });
  };

  return (
    <TaskToastContext.Provider value={toast}>
      <SelectScope api={bulk}>
      <section aria-labelledby="boards-h" className="flex flex-col gap-4">
        <h2 id="boards-h" ref={headingRef} tabIndex={-1} className="sr-only">
          Boards
        </h2>
        <p id={KEY_HINT_ID} className="sr-only">
          Up and Down go to the next card, Enter opens it, Alt plus Up or Down moves it.{helpKey ? ` ${helpKey} shows every shortcut.` : ""}
        </p>
        <div aria-live="polite" className="sr-only">
          {announce}
        </div>

        <SelectBar api={bulk} />
        <div className="flex flex-wrap items-center gap-3">
          <div className="relative min-w-0 flex-1 md:max-w-sm">
            <label htmlFor="boards-search" className="sr-only">
              {BOARD_COPY.searchAll}
            </label>
            <Search aria-hidden="true" strokeWidth={2} className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-secondary" />
            <Input
              id="boards-search"
              type="search"
              className="pl-9"
              placeholder={BOARD_COPY.searchAll}
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              autoComplete="off"
            />
          </div>
          <SelectButton api={bulk} className="md:ml-auto" />
          {!phone && sharing ? <ShowLinksButton tasks={allTasks} /> : null}
          {phone && boards.length > 0 ? (
            <div className="basis-full">
              <label htmlFor="board-picker" className="sr-only">
                Board
              </label>
              <select
                id="board-picker"
                className={controlClasses()}
                value={picked && byId.has(picked) ? picked : ids[0]}
                onChange={(e) => setPicked(e.target.value)}
              >
                {boards.map((b) => (
                  <option key={b.project_id} value={b.project_id}>
                    {b.title}
                  </option>
                ))}
              </select>
            </div>
          ) : null}
        </div>

        {boards.length === 0 ? (
          <p className="rounded-card border border-border bg-surface-raised p-4 text-secondary">{BOARD_COPY.noBoards}</p>
        ) : (
          <DndContext sensors={sensors} collisionDetection={closestCorners} onDragStart={onDragStart} onDragEnd={onDragEnd} onDragCancel={() => setDragId(null)}>
            <div className={cn("flex gap-4", !phone && "relative -mx-1 overflow-x-auto px-1 pb-3", CHAIN)}>
              {shownColumns.map((c) => (
                <BoardColumn
                  key={c.board.project_id}
                  board={c.board}
                  view={c.view}
                  tasks={c.tasks}
                  loadFailure={c.failure}
                  onRetry={c.retry}
                  retrying={c.retrying}
                  filters={c.filters}
                  filtersReady={c.filtersReady}
                  filtersFailed={c.filtersFailed}
                  onRetryFilters={c.retryFilters}
                  archived={archived}
                  onFilters={saveFor(c.board.project_id)}
                  ctx={ctx}
                  phone={phone}
                  dragEnabledFor={dragEnabledFor}
                  actionsFor={actionsFor}
                  onTicked={hold}
                  toast={toast}
                />
              ))}
              {!phone && sharing ? <BoardLinks tasks={allTasks} canLink={!archived && !bulk.on} hidden={!!dragId} /> : null}
              {!phone && tab === "active" ? (
                <div className="w-[300px] shrink-0">
                  <Button variant="secondary" className="w-full" onClick={onNewBoard}>
                    <Plus aria-hidden="true" strokeWidth={2} />
                    {BOARD_COPY.newBoard}
                  </Button>
                </div>
              ) : null}
            </div>
            <DragOverlay>
              {dragTask ? (
                <ul>
                  <CardFace task={dragTask} ctx={ctx} shared={false} done={false} check={<span className="size-11" />} className="w-[276px] shadow-overlay" />
                </ul>
              ) : null}
            </DragOverlay>
          </DndContext>
        )}
      </section>
      </SelectScope>

      <MoveToBoardDialog
        task={moveFor}
        boards={archived ? [] : boards.filter((b) => b.project_id !== moveFor?.project_id)}
        onClose={() => setMoveFor(null)}
        onPick={(toId) => {
          const task = moveFor;
          setMoveFor(null);
          if (task) void runMove(task, toId, {});
        }}
      />
      <TaskEditorDialog editor={editor} projects={projects.data ?? []} />
      <TaskDeleteConfirm flow={taskDelete} />
      <RecurringDeleteConfirm flow={taskDelete} />
    </TaskToastContext.Provider>
  );
}

/** "Move to board…": the other boards of this view; the card lands at the top of the one picked. */
function MoveToBoardDialog({
  task,
  boards,
  onClose,
  onPick,
}: {
  task: ProjectTask | null;
  boards: BoardMeta[];
  onClose: () => void;
  onPick: (projectId: string) => void;
}) {
  return (
    <Dialog
      open={!!task}
      onOpenChange={(o) => !o && onClose()}
      title="Move to board"
      description={task ? `“${task.title}” lands at the top of the board you pick.` : undefined}
      footer={
        <Button variant="secondary" onClick={onClose}>
          Cancel
        </Button>
      }
    >
      {/* UX-06c: the dialog's body scrolls; the list has no scroll of its own. */}
      <ul className="flex flex-col gap-2">
        {boards.map((b) => (
          <li key={b.project_id}>
            <Button variant="secondary" className="w-full justify-start" onClick={() => onPick(b.project_id)}>
              {b.title}
            </Button>
          </li>
        ))}
      </ul>
    </Dialog>
  );
}
