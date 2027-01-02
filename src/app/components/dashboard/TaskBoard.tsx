"use client";
import dynamic from "next/dynamic";
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode, type RefObject } from "react";
import { ChevronDown, Plus } from "lucide-react";
import LoadError from "@/app/components/LoadError";
import { SelectBar, SelectButton, SelectGroup, SelectScope, useSelectRow } from "@/app/components/bulk/SelectParts";
import { useBulkSelect } from "@/app/components/bulk/useBulkSelect";
import { EmptyHint } from "@/app/components/shortcuts/EmptyHint";
import { TaskItem } from "@/app/components/taskItem";
import { PinnedList } from "@/app/components/stars/PinnedList";
import { SortControl } from "@/app/components/sort/SortControl";
import { SortDnd, useSortRow } from "@/app/components/sort/SortDnd";
import { useListSort } from "@/app/components/sort/useListSort";
import { StarEmpty, StarPanel, StarTabs, useStarView } from "@/app/components/stars/StarTabs";
import { TagFilterBar, TagFilterButton, TagFilterEmpty, useListTags } from "@/app/components/tags/TagFilter";
import type { ITask } from "@/app/interface/ITask";
import { DONE_SETTLE_MS, splitOpenDone } from "@/app/components/tasks/doneSettle";
import { useStarredTasks } from "@/lib/query/stars";
import { dueSections } from "@/lib/bulkSelect";
import { useWarm } from "@/hooks/useWarm";
import { isStarredOpen, pinnedGroups } from "@/lib/stars";
import { SORT_COPY, TODAY_LIST } from "@/lib/taskSort";
import { cn } from "@/lib/utils";
import { DASH_COPY } from "./dashboardCopy";
import { DASH_BTN, DASH_CARD, DASH_SUB } from "./dashClasses";
import type { DashboardData } from "./useDashboardData";

const loadStarred = () => import("@/app/components/stars/StarredEverywhere").then((m) => m.StarredEverywhere);
const StarredEverywhere = dynamic(loadStarred, { ssr: false });
const ReorderPanel = dynamic(() => import("@/app/components/sort/ReorderPanel").then((m) => m.ReorderPanel), { ssr: false });

interface TaskBoardProps {
  data: Pick<DashboardData, "tasks" | "upcoming" | "upcomingState">;
  /** Today's done count (the "Completed today (N)" toggle); undefined until the today query answers. */
  doneToday: number | undefined;
  /** Where focus goes when a delete removes the button that opened its dialog. */
  headingRef: RefObject<HTMLHeadingElement | null>;
  onNewTask: () => void;
  onEditTask: (task: ITask) => void;
  /** Asks first (BUG-05). */
  onDeleteTask: (taskId: string, title: string) => void;
  onDeleteRecurring: (taskTemplateId: string, taskId: string, title?: string) => void;
  notify: (message: string, type: "info" | "success" | "error" | "warning") => void;
}

/**
 * Board 18 "Recent Tasks" (`.recent`): the 24 h window's open tasks as `.tr` rows, the "Completed today (N)" toggle
 * at the bottom, and the empty state. Behaviour is unchanged: the done moment, delete always asks, the recurring
 * delete dialog, subtasks and the editor.
 */
export default function TaskBoard({
  data,
  doneToday,
  headingRef,
  onNewTask,
  onEditTask,
  onDeleteTask,
  onDeleteRecurring,
  notify,
}: TaskBoardProps) {
  const { tasks, upcoming, upcomingState } = data;
  useWarm(loadStarred);
  const [showCompletedTasks, setShowCompletedTasks] = useState(false);
  const [expandedTaskIds, setExpandedTaskIds] = useState<Set<string>>(new Set());

  const handleToggleSubtasks = useCallback((taskId: string) => {
    setExpandedTaskIds((prev) => {
      const next = new Set(prev);
      if (next.has(taskId)) next.delete(taskId);
      else next.add(taskId);
      return next;
    });
  }, []);

  // UX-09: a just-ticked task stays in the open list until the check's ripple and the strike have played; the
  // row keeps its key, so the check isn't remounted mid-animation.
  const [settling, setSettling] = useState<ReadonlySet<string>>(new Set());
  const timers = useRef(new Map<string, ReturnType<typeof setTimeout>>());
  useEffect(() => {
    const map = timers.current;
    return () => map.forEach((t) => clearTimeout(t));
  }, []);
  const hold = useCallback((taskId: string) => {
    setSettling((s) => new Set(s).add(taskId));
    clearTimeout(timers.current.get(taskId));
    timers.current.set(
      taskId,
      setTimeout(() => {
        timers.current.delete(taskId);
        setSettling((s) => {
          const next = new Set(s);
          next.delete(taskId);
          return next;
        });
      }, DONE_SETTLE_MS)
    );
  }, []);

  const split = useMemo(() => splitOpenDone<ITask>(tasks, settling), [tasks, settling]);
  // FEAT-23: the open tasks in the sort picked for Today.
  const groups = useMemo(() => pinnedGroups(split.open), [split.open]);
  const sort = useListSort({ list: TODAY_LIST, name: "Today", groups });
  const [reordering, setReordering] = useState(false);
  const open = sort.rows;

  // FEAT-22: starred tasks on top, and the tabs (this list, its starred tasks, every project's).
  const [view, setView] = useStarView("today");
  const starredTasks = useStarredTasks();
  const allStarred = open.filter((t) => t.starred);
  // FEAT-26: the tag filter hides rows; the tabs' counts and the manual order still know the whole list.
  const inView = useMemo(() => (view === "starred" ? sort.rows.filter((t) => t.starred) : sort.rows), [view, sort.rows]);
  const tags = useListTags(TODAY_LIST, inView);
  const shownOpen = open.filter(tags.pass);
  const openStarred = allStarred.filter(tags.pass);
  const done = split.done.filter(tags.pass);

  // FEAT-28: selecting works on the list that shows ("Starred everywhere" has its own).
  const listed = view === "starred" ? openStarred : shownOpen;
  const bulk = useBulkSelect({ rows: listed.filter((t) => t.status !== "Complete"), enabled: view !== "everywhere" && !reordering });

  const row = (task: ITask, prefix: string) => (
    // Calm and Field notes rule each row off from the one above (`--dash-row-bt`); Classic draws a priority edge.
    <TodayRow key={`${prefix}-${task.task_id}`} task={task}>
      <TaskItem
        task={task}
        handleUpdateTask={() => onEditTask(task)}
        handleDeleteTask={onDeleteTask}
        handleDeleteRecurringTasks={(templateId: string, taskId: string, title?: string) => onDeleteRecurring(templateId, taskId, title)}
        showSubtasks={expandedTaskIds.has(task.task_id)}
        onToggleSubtasks={handleToggleSubtasks}
        notify={notify}
        subTasks={task.subInstances}
        onTicked={hold}
      />
    </TodayRow>
  );

  return (
    <SelectScope api={bulk}>
    <section
      aria-labelledby="dash-recent"
      className={`${DASH_CARD} flex flex-col gap-[14px] p-5 min-[900px]:row-span-2 min-[900px]:p-6`}
    >
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2
            id="dash-recent"
            ref={headingRef}
            tabIndex={-1}
            className="text-th-ink-hd outline-none [font-family:var(--dash-f-rt)] [font-weight:var(--dash-rt-w)] [font-size:var(--dash-rt-size)] [line-height:var(--dash-rt-lh)] [letter-spacing:var(--dash-ls-head)]"
          >
            {DASH_COPY.recent.heading}
          </h2>
          <p className={DASH_SUB}>{DASH_COPY.recent.sub}</p>
        </div>
        <button type="button" className={DASH_BTN} onClick={onNewTask}>
          <Plus aria-hidden="true" strokeWidth={2} />
          {DASH_COPY.recent.newTask}
        </button>
      </div>

      {upcomingState.status === "ready" && upcomingState.refreshFailure && (
        <LoadError
          widget="your tasks"
          failure={upcomingState.refreshFailure}
          onRetry={() => void upcoming.refetch()}
          retrying={upcoming.isFetching}
          variant="compact"
        />
      )}

      <SelectBar api={bulk} />
      {upcomingState.status !== "error" && !bulk.on && (
        <StarTabs
          id="today-stars"
          view={view}
          onChange={setView}
          starred={allStarred.length}
          everywhere={starredTasks.data?.filter(isStarredOpen).length}
        />
      )}
      {view !== "everywhere" && upcomingState.status !== "error" && upcomingState.status !== "loading" && !reordering && (
        <>
          {bulk.on ? null : (
            <SortControl
              api={sort}
              onReorder={() => setReordering(true)}
              tags={
                <>
                  <TagFilterButton api={tags} />
                  <SelectButton api={bulk} />
                </>
              }
              className="-my-1"
            />
          )}
          <TagFilterBar api={tags} />
        </>
      )}

      <StarPanel id="today-stars" view={view} className="flex flex-1 flex-col gap-[14px]">
      {view === "everywhere" ? (
        <StarredEverywhere query={starredTasks} onEdit={onEditTask} onStatusError={(m) => notify(m, "error")} />
      ) : upcomingState.status === "error" ? (
        <LoadError widget="your tasks" failure={upcomingState.failure} onRetry={() => void upcoming.refetch()} retrying={upcoming.isFetching} />
      ) : reordering ? (
        <ReorderPanel api={sort} onClose={() => setReordering(false)} />
      ) : bulk.on ? (
        dueSections(listed, new Date()).map((g) => (
          <section key={g.key} aria-labelledby={`today-due-${g.key}`}>
            <div className="flex min-h-11 items-center justify-between gap-3">
              <h3 id={`today-due-${g.key}`} className="font-body text-[13px] font-bold leading-5 text-th-ink-sub">
                {g.label} · {g.rows.length}
              </h3>
              <SelectGroup api={bulk} rows={g.rows.filter((t) => bulk.selectable(t.task_id))} name={g.label} />
            </div>
            <ul className="flex flex-col gap-1">{g.rows.map((t) => row(t, "active"))}</ul>
          </section>
        ))
      ) : view === "starred" ? (
        openStarred.length > 0 ? (
          <SortDnd api={sort}>
            <PinnedList className="flex flex-col gap-1" tasks={openStarred} sort={sort} row={(t) => row(t, "active")} showAll />
          </SortDnd>
        ) : tags.on && allStarred.length > 0 ? (
          <TagFilterEmpty />
        ) : (
          <StarEmpty />
        )
      ) : upcomingState.status === "empty" || (upcomingState.status === "ready" && open.length === 0 && split.done.length === 0) ? (
        <div className="flex flex-1 flex-col items-center justify-center gap-2.5 px-2.5 py-10 text-center">
          <h3 className="text-xl font-bold leading-[26px] text-th-ink-hd [font-family:var(--dash-f-body)]">{DASH_COPY.recent.emptyTitle}</h3>
          <p className="text-[15px] leading-5 text-th-ink-sub">{sort.picked ? SORT_COPY.empty : DASH_COPY.recent.emptyBody}</p>
          <EmptyHint className="text-th-ink-sub" />
        </div>
      ) : (
        <>
          {shownOpen.length > 0 ? (
            <SortDnd api={sort}>
              <PinnedList
                sort={sort}
                className="flex flex-col gap-1"
                gapClassName="h-2"
                countClassName="flex min-h-11 items-center gap-2 pl-3 text-sm leading-5 text-th-ink-sub"
                tasks={shownOpen}
                row={(t) => row(t, "active")}
              />
            </SortDnd>
          ) : open.length > 0 ? (
            <TagFilterEmpty />
          ) : (
            // Not drawn on board 18: everything in the window is done. The R1 copy stays.
            <div className="flex flex-1 flex-col items-center justify-center gap-2.5 px-2.5 py-10 text-center">
              <h3 className="text-xl font-bold leading-[26px] text-th-ink-hd [font-family:var(--dash-f-body)]">All caught up!</h3>
              <p className="text-[15px] leading-5 text-th-ink-sub">You&apos;ve completed all your tasks. Time to celebrate or add a new challenge!</p>
            </div>
          )}
          {done.length > 0 && (
            <div className="mt-auto flex flex-col gap-1">
              <button
                type="button"
                aria-expanded={showCompletedTasks}
                onClick={() => setShowCompletedTasks((v) => !v)}
                className="flex min-h-11 items-center gap-1.5 self-start text-sm font-semibold text-th-ink-sub hover:text-th-ink-hd focus-visible:[outline-style:solid] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus-ring"
              >
                Completed today ({tags.on ? done.length : (doneToday ?? done.length)})
                <ChevronDown aria-hidden="true" strokeWidth={2} className={`size-4 transition-transform duration-200 ${showCompletedTasks ? "rotate-180" : ""}`} />
              </button>
              {showCompletedTasks && <ul className="flex flex-col gap-1">{done.map((t) => row(t, "completed"))}</ul>}
            </div>
          )}
        </>
      )}
      </StarPanel>
    </section>
    </SelectScope>
  );
}

/** One row's `<li>`. Calm and Field notes rule each row off from the one above (`--dash-row-bt`). */
function TodayRow({ task, children }: { task: ITask; children: ReactNode }) {
  const { props, parts } = useSortRow(task.task_id, "-left-3");
  const select = useSelectRow(task);
  return (
    // eslint-disable-next-line jsx-a11y/no-noninteractive-element-interactions -- Alt with an arrow moves the row; Reorder tasks is the control
    <li
      {...props}
      {...select.props}
      data-task-id={task.task_id}
      className={cn("border-solid border-th-edge [border-top-width:var(--dash-row-bt)] first:border-t-0", props.className, select.on && "flex items-center rounded-[var(--dash-row-r)] pr-2", select.className)}
    >
      {parts}
      {select.box}
      {select.on ? <div className="min-w-0 flex-1">{children}</div> : children}
      {select.note}
    </li>
  );
}
