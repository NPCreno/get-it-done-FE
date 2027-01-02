"use client";
import { useCallback, useEffect, useMemo, useRef, useState, type ReactElement } from "react";
import { Clock } from "lucide-react";
import LoadError from "@/app/components/LoadError";
import { SelectBar, SelectButton, SelectGroup, SelectScope, PICKED_CORNERS, useSelectRow } from "@/app/components/bulk/SelectParts";
import { useBulkSelect, useSelect } from "@/app/components/bulk/useBulkSelect";
import { TaskLine } from "@/app/components/links/TaskLine";
import { FileMark } from "@/app/components/files/FileMark";
import { DescriptionMark } from "@/app/components/richText/DescriptionMark";
import { RepeatBadge, RepeatProgress } from "@/app/components/repeating/RepeatingParts";
import { ReorderPanel } from "@/app/components/sort/ReorderPanel";
import { SortControl } from "@/app/components/sort/SortControl";
import { SortDnd, UndatedLabel, useSortRow } from "@/app/components/sort/SortDnd";
import { useListSort, type ListSortApi } from "@/app/components/sort/useListSort";
import { useSortFade } from "@/app/components/sort/useSortFade";
import { DONE_SETTLE_MS } from "@/app/components/projects/projectPage";
import { TagFilterBar, TagFilterButton, TagFilterEmpty, useListTags } from "@/app/components/tags/TagFilter";
import { TaskTags } from "@/app/components/tags/TaskTags";
import { useTaskDone } from "@/app/components/tasks/useTaskDone";
import { DoneCheck } from "@/app/components/ui/DoneCheck";
import { doneTitleClasses } from "@/app/components/ui/doneMoment";
import type { StarredTask } from "@/app/contracts/responses";
import type { ITask } from "@/app/interface/ITask";
import { loadStateOf } from "@/lib/query/loadState";
import type { useStarredTasks } from "@/lib/query/stars";
import { REPEAT_COPY, isRepeatRow, localDate, repeatMeta } from "@/lib/repeating";
import { STAR_COPY, groupByProject, isStarredOpen } from "@/lib/stars";
import { EVERYWHERE_LIST, SORT_COPY, undatedLabel, type SortGroup } from "@/lib/taskSort";
import { cn } from "@/lib/utils";
import { whenLabel } from "@/lib/whenLabel";
import { StarButton } from "./StarButton";
import { StarEmpty } from "./StarTabs";
import { useStarSlide } from "./useStarSlide";
import { useTaskStar } from "./useTaskStar";

const ROW = "flex min-h-[60px] items-center gap-0.5 border-t border-border py-1.5 pl-1.5 pr-3 first:border-t-0";
const never = () => false;

/** A just-ticked row stays until the check's done moment has played. */
export function useHeld(): [ReadonlySet<string>, (taskId: string) => void] {
  const [held, setHeld] = useState<ReadonlySet<string>>(new Set());
  const timers = useRef(new Set<ReturnType<typeof setTimeout>>());
  useEffect(() => {
    const all = timers.current;
    return () => all.forEach((t) => clearTimeout(t));
  }, []);
  const hold = useCallback((id: string) => {
    setHeld((s) => new Set(s).add(id));
    timers.current.add(
      setTimeout(() => {
        setHeld((s) => {
          const next = new Set(s);
          next.delete(id);
          return next;
        });
      }, DONE_SETTLE_MS)
    );
  }, []);
  return [held, hold];
}

/** FEAT-22 "Starred everywhere": my unfinished starred tasks of every project, undated ones included. */
export function StarredEverywhere({
  query,
  onEdit,
  onStatusError,
}: {
  query: ReturnType<typeof useStarredTasks>;
  onEdit: (task: ITask) => void;
  onStatusError: (message: string) => void;
}) {
  const state = loadStateOf(query, never);
  const [held, hold] = useHeld();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const now = useMemo(() => new Date(), [query.dataUpdatedAt]);

  const data = query.data;
  const groups = useMemo(
    () =>
      groupByProject((data ?? []).filter((t) => isStarredOpen(t) || (t.starred && held.has(t.task_id)))).map((g) => ({
        key: g.key,
        label: g.title,
        rows: g.rows,
      })),
    [data, held]
  );
  // FEAT-23: its own sort, apart from Today's, inside each project.
  const sort = useListSort({ list: EVERYWHERE_LIST, name: STAR_COPY.everywhere, groups, edgeText: SORT_COPY.projectEdge });
  const [reordering, setReordering] = useState(false);
  const tags = useListTags(EVERYWHERE_LIST, sort.rows);
  const bulk = useBulkSelect({ rows: sort.rows.filter((t) => tags.pass(t) && (t.status !== "Complete" || !!t.repeat)), enabled: !reordering });

  if (state.status === "error")
    return <LoadError widget="your starred tasks" failure={state.failure} onRetry={() => void query.refetch()} retrying={query.isFetching} />;
  if (state.status === "loading") return <StarredSkeleton />;
  if (sort.rows.length === 0) return <StarEmpty everywhere />;
  if (reordering) return <ReorderPanel api={sort} onClose={() => setReordering(false)} />;
  const shown = sort.groups.map((g) => ({ ...g, rows: g.rows.filter(tags.pass) })).filter((g) => g.rows.length > 0);
  return (
    <SelectScope api={bulk}>
    <div className="flex flex-col gap-4">
      <SelectBar api={bulk} />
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
          className="sm:[&>p]:text-right"
        />
      )}
      <TagFilterBar api={tags} className="-mt-1" />
      {tags.on && tags.shown === 0 ? <TagFilterEmpty /> : null}
      <SortDnd api={sort} off={bulk.on}>
        {shown.map((g) => (
          <ProjectGroup key={g.key} group={g} sort={sort} row={(t) => <StarredRow key={t.task_id} task={t} now={now} onEdit={onEdit} onTicked={hold} onStatusError={onStatusError} />} />
        ))}
      </SortDnd>
    </div>
    </SelectScope>
  );
}

/** "Home · 2" and its starred tasks. */
function ProjectGroup({ group: g, sort, row }: { group: SortGroup<StarredTask>; sort: ListSortApi; row: (t: StarredTask) => ReactElement }) {
  const ref = useRef<HTMLUListElement>(null);
  const bulk = useSelect();
  useStarSlide(ref, String(sort.moves));
  useSortFade(ref, sort.sort);
  const label = undatedLabel(g.rows, sort.sort.field);
  const items = g.rows.map(row);
  if (label) items.splice(g.rows.findIndex((t) => !t.due_date), 0, <UndatedLabel key="undated" text={label} />);
  return (
    <section aria-labelledby={`starred-g-${g.key}`} className="flex flex-col gap-1.5">
      <div className="flex items-center justify-between gap-3 px-1">
        <h3 id={`starred-g-${g.key}`} className="font-body text-[13px] font-semibold leading-5 text-secondary">
          {g.label} · {g.rows.length}
        </h3>
        {bulk ? <SelectGroup api={bulk} rows={g.rows.filter((t) => bulk.selectable(t.task_id))} name={g.label ?? ""} /> : null}
      </div>
      <ul ref={ref} className="rounded-card border border-border bg-surface-raised">
        {items}
      </ul>
    </section>
  );
}

export function StarredRow({
  task,
  now,
  onEdit,
  onTicked,
  onStatusError,
}: {
  task: StarredTask;
  now: Date;
  onEdit: (task: ITask) => void;
  onTicked: (taskId: string) => void;
  onStatusError: (message: string) => void;
}) {
  const done = useTaskDone(task, { onError: onStatusError });
  const star = useTaskStar(task);
  const when = whenLabel(task.due_date, now);
  const sortRow = useSortRow(task.task_id);
  const select = useSelectRow(task);
  const repeat = isRepeatRow(task) ? task : null;
  const tickable = !repeat || repeat.repeat.due_today;
  return (
    // eslint-disable-next-line jsx-a11y/no-noninteractive-element-interactions -- the keys of a task work anywhere on its row
    <li
      {...sortRow.props}
      {...select.props}
      tabIndex={-1}
      className={cn(ROW, "focus-visible:[outline-style:solid] focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-focus-ring", sortRow.props.className, select.className, PICKED_CORNERS)}
      data-task-id={task.task_id}
      onKeyDown={(e) => {
        star.onKeyDown(e);
        sortRow.props.onKeyDown?.(e);
      }}
    >
      {sortRow.parts}
      {select.box}
      {tickable ? (
        <DoneCheck
          done={done.done}
          title={task.title}
          disabled={done.pending}
          onToggle={() => {
            done.toggle(() => onTicked(task.task_id));
          }}
        />
      ) : (
        <span className="grid size-11 shrink-0 place-items-center" title={REPEAT_COPY.notDueHint}>
          <button
            type="button"
            disabled
            aria-label={`${task.title}: not due today`}
            className="size-[22px] rounded-full border-2 border-dashed border-border-strong opacity-70"
          />
        </span>
      )}
      <StarButton taskId={task.task_id} title={task.title} starred={star.starred} onToggle={star.toggle} />
      <div className="min-w-0 flex-1 py-1 pl-1">
        <button
          type="button"
          data-row-open=""
          data-row-title=""
          onClick={() => onEdit(task)}
          className={cn(
            "max-w-full break-words text-left text-base leading-6 text-primary hover:underline focus-visible:[outline-style:solid] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus-ring",
            doneTitleClasses(done.done)
          )}
        >
          {task.title}
        </button>
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm leading-5 text-secondary">
          <DescriptionMark text={task.description} />
          <FileMark files={task.files} />
          <TaskTags task={task} />
          <span className={cn(task.priority === "High" && "font-bold text-primary")}>{task.priority}</span>
          {repeat ? (
            <>
              <RepeatBadge task={repeat} />
              <RepeatProgress task={repeat} />
              <span>{repeatMeta(repeat, undefined, localDate(now)).text}</span>
            </>
          ) : (
            <span className="inline-flex items-center gap-1">
              {when.late ? <Clock aria-hidden="true" strokeWidth={2} className="size-4 shrink-0" /> : null}
              {when.text}
            </span>
          )}
        </div>
        <TaskLine task={task} onOpenTask={() => onEdit(task)} />
      </div>
      {select.note}
    </li>
  );
}

function StarredSkeleton() {
  return (
    <div role="status" aria-label="Loading starred tasks" className="rounded-card border border-border bg-surface-raised">
      {[0, 1, 2].map((i) => (
        <div key={i} aria-hidden="true" className="flex min-h-[60px] items-center gap-3 border-t border-border px-4 first:border-t-0">
          <span className="size-6 shrink-0 rounded-full bg-surface-sunken" />
          <span className="h-4 w-1/2 animate-pulse rounded bg-surface-sunken motion-reduce:animate-none" />
        </div>
      ))}
    </div>
  );
}
