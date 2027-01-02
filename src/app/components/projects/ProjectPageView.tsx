"use client";
import dynamic from "next/dynamic";
import { Suspense, useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { ArrowLeft, Ellipsis, Folder } from "lucide-react";
import ToastHost from "@/app/components/ToastHost";
import LoadingPage from "@/app/components/loader";
import LoadError from "@/app/components/LoadError";
import { SelectBar, SelectButton, SelectGroup, SelectScope } from "@/app/components/bulk/SelectParts";
import { useBulkSelect } from "@/app/components/bulk/useBulkSelect";
import { PAGE_IN_CLASS } from "@/app/components/loaderClasses";
import TaskEditorDialog from "@/app/components/tasks/TaskEditorDialog";
import LinkedTaskOpener from "@/app/components/search/LinkedTaskOpener";
import TaskDeleteConfirm from "@/app/components/tasks/TaskDeleteConfirm";
import RecurringDeleteConfirm from "@/app/components/tasks/RecurringDeleteConfirm";
import InlineQuickAdd from "@/app/components/quickAdd/InlineQuickAdd";
import QuickAddButton from "@/app/components/quickAdd/QuickAddButton";
import { RepeatingSection } from "@/app/components/repeating/RepeatingSection";
import { PinnedList } from "@/app/components/stars/PinnedList";
import { SortControl } from "@/app/components/sort/SortControl";
import { SortDnd } from "@/app/components/sort/SortDnd";
import { useListSort } from "@/app/components/sort/useListSort";
import { SORT_COPY, upNextList } from "@/lib/taskSort";
import { isStarredOpen, pinnedGroups } from "@/lib/stars";
import { StarEmpty, StarPanel, StarTabs, useStarView } from "@/app/components/stars/StarTabs";
import { TagFilterBar, TagFilterButton, TagFilterEmpty, useListTags } from "@/app/components/tags/TagFilter";
import { TaskToastContext } from "@/app/components/tasks/useTaskDone";
import { useTaskDelete } from "@/app/components/tasks/useTaskDelete";
import { useTaskEditor } from "@/app/components/tasks/useTaskEditor";
import { TableLoading } from "@/app/components/table/TableLoading";
import { ScopeTabs, ViewTabs } from "@/app/components/table/ViewTabs";
import { Button } from "@/app/components/ui/button";
import { EmptyState, ProgressBar } from "@/app/components/ui/display";
import { Menu, MenuItem, MenuSeparator } from "@/app/components/ui/menu";
import { ConfirmDialog, TRASH_NOTE } from "@/app/components/ui/overlay";
import type { ProjectStatus } from "@/app/contracts/enums";
import type { ProjectSummary } from "@/app/contracts/responses";
import type { ITask } from "@/app/interface/ITask";
import { useToastController } from "@/hooks/useToastController";
import { useWarm } from "@/hooks/useWarm";
import { useFirstLoad, usePageIn, usePresence } from "@/hooks/usePresence";
import { isUserFacing } from "@/lib/apiClient";
import { setFlashToast } from "@/lib/flashToast";
import { trashIdOf } from "@/app/contracts/trash";
import { useChatMembers, useChatUnread, useRemoveChatMember } from "@/lib/query/chat";
import { loadStateOf } from "@/lib/query/loadState";
import { useDeleteProject, useSetProjectStatus } from "@/lib/query/mutations";
import { useAllProjectTasks, useProjectSummary, useProjects, useSessionUserId } from "@/lib/query/queries";
import { useStarredTasks } from "@/lib/query/stars";
import { settled } from "@/lib/query/unwrap";
import { useSharingEnabled } from "@/lib/sharing";
import { openTimerDialog } from "@/lib/timerDialog";
import { timerService } from "@/lib/timerService";
import { cn } from "@/lib/utils";
import { projectHref, projectViewOf, readProjectView, writeProjectView } from "@/lib/projectView";
import { isOpenRow, sharedWith } from "@/lib/tableView";
import { FINISHED_MS, finishesNow, isRepeatRow, repeatDeleteCopy, repeatFinished, showRepeatingSection, splitRepeating } from "@/lib/repeating";
import ProjectEditorDialog from "./ProjectEditorDialog";
import { ProjectAbout } from "./ProjectAbout";
import { HEADING, LABEL_H } from "./ProjectRow";
import { DoneTaskRow, OpenTaskRow, TASK_ROW } from "./ProjectTaskRows";
import type { RepeatTask } from "@/app/components/repeating/RepeatingParts";
import { focusText, percentDone, projectsHref, type ProjectsLayout } from "./projectCopy";
import {
  DONE_SETTLE_MS,
  NOT_AVAILABLE,
  NOTHING_LEFT,
  doneView,
  sortDone,
  splitTasks,
  statusActions,
  statusToast,
} from "./projectPage";
import { useProjectEditor } from "./useProjectEditor";

// PERF-03: shown only when asked for, so each is a chunk of its own.
const loadTable = () => import("@/app/components/table/ProjectTable").then((m) => m.ProjectTable);
const ProjectTable = dynamic(loadTable, { ssr: false, loading: TableLoading });
const loadTimeline = () => import("@/app/components/timeline/Timeline").then((m) => m.Timeline);
const Timeline = dynamic(loadTimeline, { ssr: false, loading: TableLoading });
const loadStarred = () => import("@/app/components/stars/StarredEverywhere").then((m) => m.StarredEverywhere);
const StarredEverywhere = dynamic(loadStarred, { ssr: false });
const ReorderPanel = dynamic(() => import("@/app/components/sort/ReorderPanel").then((m) => m.ReorderPanel), { ssr: false });
const ChatPanel = dynamic(() => import("@/app/components/chat/ChatPanel"), { ssr: false });
const MembersDialog = dynamic(() => import("@/app/components/chat/MembersDialog"), { ssr: false });

const TITLE = "font-head [font-weight:var(--w-head)] text-[28px] leading-[34px] tracking-[-.015em] md:text-[34px] md:leading-10";
const NO_TASKS: ITask[] = [];
const never = () => false;

/**
 * The project page (board 09, plan 55-R3b §2), replacing the view-project modal. The summary
 * (`/projects/:id/summary`) gives the header, the focus numbers and the About card; the tasks come from
 * `getTasksByProj` over every date. Board 09's content padding is 8 px less at the top than the shell's
 * (16 / 24 / 32) and 48 at the bottom, hence the margins on the root.
 */
export default function ProjectPageView({ projectId }: { projectId: string }) {
  useWarm(loadTable);
  useWarm(loadTimeline);
  useWarm(loadStarred);
  const toast = useToastController();
  const router = useRouter();
  const headingRef = useRef<HTMLHeadingElement>(null);
  const editor = useTaskEditor(toast);
  const projectEditor = useProjectEditor(toast, editor, headingRef);
  const taskDelete = useTaskDelete(toast, editor, headingRef);
  const projects = useProjects();

  const summaryQuery = useProjectSummary(projectId);
  const tasksQuery = useAllProjectTasks(projectId);
  const summaryState = loadStateOf(summaryQuery, never);
  const notAvailable = summaryState.status === "error" && summaryState.failure.status === 404;
  const tasksState = loadStateOf(tasksQuery, never);
  const loading = summaryState.status === "loading" || (!notAvailable && tasksState.status === "loading");
  const firstLoad = useFirstLoad(loading);
  const loader = usePresence(firstLoad);
  const pageIn = usePageIn(loader.leaving);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const now = useMemo(() => new Date(), [summaryQuery.dataUpdatedAt, tasksQuery.dataUpdatedAt]);

  const summary = summaryState.status === "ready" ? summaryState.data : null;
  const editorOpen = editor.open;
  const openLinked = useCallback((task: ITask) => editorOpen({ mode: "update", task }), [editorOpen]);

  return (
    <TaskToastContext.Provider value={toast}>
      <ToastHost controller={toast} />
      {/* FEAT-20: a search result's link opens its task here. */}
      <Suspense fallback={null}>
        <LinkedTaskOpener rows={tasksState.status === "ready" ? tasksState.data : undefined} onOpen={openLinked} toast={toast} />
      </Suspense>
      <div
        className={cn("-mt-2 flex flex-col gap-6 font-body text-base leading-6 md:mb-4 desk:mb-2", pageIn.active && PAGE_IN_CLASS)}
        onAnimationEnd={pageIn.onAnimationEnd}
      >
        {notAvailable ? (
          <NotAvailable />
        ) : summaryState.status === "error" ? (
          <LoadError
            widget="this project"
            failure={summaryState.failure}
            onRetry={() => void summaryQuery.refetch()}
            retrying={summaryQuery.isFetching}
          />
        ) : summary ? (
          <ProjectBody
            summary={summary}
            refreshFailure={summaryState.status === "ready" ? summaryState.refreshFailure : undefined}
            onRetrySummary={() => void summaryQuery.refetch()}
            summaryRetrying={summaryQuery.isFetching}
            tasks={tasksState.status === "ready" ? tasksState.data : NO_TASKS}
            tasksState={tasksState}
            onRetryTasks={() => void tasksQuery.refetch()}
            tasksRetrying={tasksQuery.isFetching}
            now={now}
            headingRef={headingRef}
            toast={toast}
            onEditProject={() => projectEditor.open(projectId)}
            onEditTask={(task) => editor.open({ mode: "update", task })}
            onDeleteTask={(task) => taskDelete.requestDelete(task.task_id, task.title)}
            onNewRepeating={() => editor.open({ mode: "create", projectId, recurring: true })}
            onDeleteRepeating={(task) =>
              taskDelete.requestRecurringDelete(task.repeat.template_id, task.task_id, task.title, repeatDeleteCopy(task))
            }
            onLeft={(title) => {
              setFlashToast({ title: "Left project", description: `You left ${title}` });
              router.push("/projects");
            }}
            onDeleted={(trashId) => {
              setFlashToast({ title: "Moved to Trash", description: `${summary.title || "Your project"} and its tasks stay there for 30 days.`, undoTrashId: trashId });
              router.push(projectsHref(summary.status));
            }}
          />
        ) : null}
      </div>

      {loader.mounted && <LoadingPage leaving={loader.leaving} />}

      <ProjectEditorDialog editor={projectEditor} />
      <TaskEditorDialog editor={editor} projects={projects.data ?? []} />
      <TaskDeleteConfirm flow={taskDelete} />
      <RecurringDeleteConfirm flow={taskDelete} />
    </TaskToastContext.Provider>
  );
}

function NotAvailable() {
  return (
    <EmptyState
      headingLevel={2}
      icon={<Folder strokeWidth={2} />}
      title={NOT_AVAILABLE.title}
      body={NOT_AVAILABLE.body}
      action={
        <Button asChild variant="secondary">
          <Link href="/projects">
            <ArrowLeft aria-hidden="true" strokeWidth={2} />
            {NOT_AVAILABLE.back}
          </Link>
        </Button>
      }
    />
  );
}

type ToastLike = ReturnType<typeof useToastController>;

interface BodyProps {
  summary: ProjectSummary;
  refreshFailure: Parameters<typeof LoadError>[0]["failure"] | undefined;
  onRetrySummary: () => void;
  summaryRetrying: boolean;
  tasks: ITask[];
  tasksState: ReturnType<typeof loadStateOf<ITask[]>>;
  onRetryTasks: () => void;
  tasksRetrying: boolean;
  now: Date;
  headingRef: React.RefObject<HTMLHeadingElement | null>;
  toast: ToastLike;
  onEditProject: () => void;
  onEditTask: (task: ITask) => void;
  onDeleteTask: (task: ITask) => void;
  /** BUG-10: "+ New repeating" and a repeating row's Delete (the "only this / every repeat" dialog). */
  onNewRepeating: () => void;
  onDeleteRepeating: (task: RepeatTask) => void;
  onLeft: (title: string) => void;
  /** FEAT-21: the trash entry, for the projects list's Undo (null without one). */
  onDeleted: (trashId: string | null) => void;
}

function ProjectBody(p: BodyProps) {
  const { summary, tasks, now, toast } = p;
  const title = summary.title || "Untitled project";
  const isOwner = summary.role === "owner";
  const me = useSessionUserId();
  const sharing = useSharingEnabled();
  const members = useChatMembers(summary.project_id, { enabled: sharing });
  const unread = useChatUnread().countFor(summary.project_id);
  const setStatus = useSetProjectStatus();
  const deleteProject = useDeleteProject();
  const leave = useRemoveChatMember(summary.project_id);
  const [dialog, setDialog] = useState<"members" | "chat" | "delete" | "leave" | null>(null);

  // A just-ticked task stays in Up next until the done moment has played.
  const [settling, setSettling] = useState<ReadonlySet<string>>(new Set());
  const timers = useRef(new Map<string, ReturnType<typeof setTimeout>>());
  useEffect(() => {
    const map = timers.current;
    return () => map.forEach((t) => clearTimeout(t));
  }, []);
  const hold = useCallback((taskId: string, ms = DONE_SETTLE_MS) => {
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
      }, ms)
    );
  }, []);

  // BUG-10 B: repeating tasks come as one row each and get their own section; progress counts the rest.
  // FEAT-25: a repeat whose N times are all done moves to Done after its message.
  const { plain, repeating, finished } = useMemo(() => {
    const over = (t: ITask) => repeatFinished(t) && !settling.has(t.task_id);
    return { ...splitRepeating(tasks.filter((t) => !over(t))), finished: tasks.filter(over) };
  }, [tasks, settling]);
  const tickedRepeat = (t: RepeatTask) => {
    if (finishesNow(t)) hold(t.task_id, DONE_SETTLE_MS + FINISHED_MS);
  };
  const { open, done } = useMemo(() => {
    const split = splitTasks(plain, settling);
    return { ...split, done: sortDone([...split.done, ...finished]) };
  }, [plain, settling, finished]);
  const tasksReady = p.tasksState.status === "ready";
  const doneCount = tasksReady ? plain.filter((t) => t.status === "Complete").length : summary.done;
  const total = tasksReady ? plain.length : summary.total;
  // FEAT-22: the tabs (this project, its starred tasks, every project's).
  const [view, setView] = useStarView(summary.project_id);
  const starredTasks = useStarredTasks();
  const starredOnly = view === "starred";
  const repeatingInView = starredOnly ? repeating.filter((t) => t.starred) : repeating;
  // FEAT-23: Up next in the sort picked for this project (repeating tasks keep their own fixed order).
  const openGroups = useMemo(() => pinnedGroups(open), [open]);
  const sort = useListSort({ list: upNextList(summary.project_id), name: "Up next", groups: openGroups });
  const [reordering, setReordering] = useState(false);
  const openInView = starredOnly ? sort.rows.filter((t) => t.starred) : sort.rows;
  // FEAT-26: one tag filter for the page's three sections.
  const tags = useListTags(upNextList(summary.project_id), [...repeatingInView, ...openInView]);
  const shownRepeating = repeatingInView.filter(tags.pass);
  const shownOpen = openInView.filter(tags.pass);
  const shownDone = done.filter(tags.pass);
  const starredCount = open.filter((t) => t.starred).length + repeating.filter((t) => t.starred).length;
  const people = members.data ? [members.data.owner, ...members.data.members] : null;
  const shared = !isOwner || (members.data?.members.length ?? 0) > 0;

  // FEAT-27, FEAT-33: this project as a table, or over time; it opens in the view last used for it.
  const router = useRouter();
  const param = useSearchParams()?.get("view");
  const layout = projectViewOf(param, readProjectView(me ?? "", summary.project_id));
  const table = layout === "table";
  const setLayout = (to: ProjectsLayout | "timeline") => {
    if (to === "boards") return router.push(projectsHref(summary.status, "boards"));
    writeProjectView(me ?? "", summary.project_id, to);
    router.replace(projectHref(summary.project_id, to), { scroll: false });
  };
  // FEAT-28: Repeating and Up next are selected together (the table and Starred everywhere select on their own).
  const pickable = shownOpen.filter((t) => t.status !== "Complete");
  const bulk = useBulkSelect({
    rows: [...shownRepeating, ...pickable],
    enabled: tasksReady && layout === "list" && view !== "everywhere" && !reordering,
    archived: summary.status === "archived",
  });
  const layoutTabs = <ViewTabs<ProjectsLayout | "timeline"> value={layout} onChange={setLayout} timeline />;
  const others = people?.filter((x) => x.user_id !== me).map((x) => x.username) ?? [];
  const openCount = tasksReady ? tasks.filter(isOpenRow).length : summary.open;

  const changeStatus = async (to: ProjectStatus) => {
    const from = summary.status;
    const result = await settled(setStatus.mutateAsync({ projectId: summary.project_id, status: to }));
    if (!result.ok) {
      if (isUserFacing(result.failure)) toast.failure(result.failure);
      return;
    }
    const copy = statusToast(to);
    toast.success(
      copy.title,
      undefined,
      copy.undo
        ? {
            label: "Undo",
            onAction: () => {
              void settled(setStatus.mutateAsync({ projectId: summary.project_id, status: from })).then((r) => {
                if (!r.ok && isUserFacing(r.failure)) toast.failure(r.failure);
              });
            },
          }
        : undefined
    );
  };

  const confirmDelete = async () => {
    const result = await settled(deleteProject.mutateAsync(summary.project_id));
    setDialog(null);
    if (result.ok) p.onDeleted(trashIdOf(result.data.data));
    else if (isUserFacing(result.failure)) toast.failure(result.failure);
  };

  const confirmLeave = async () => {
    setDialog(null);
    if (!me) return;
    const result = await settled(leave.mutateAsync(me));
    if (result.ok) p.onLeft(title);
    else if (isUserFacing(result.failure)) toast.failure(result.failure);
  };

  const focusOn = (task: ITask) => {
    timerService.linkTask({ taskId: task.task_id, title: task.title });
    openTimerDialog();
  };

  return (
    <>
      <nav aria-label="Breadcrumb" className="flex items-center gap-1 text-sm leading-5 text-secondary">
        <Link
          href={projectsHref(summary.status)}
          className="inline-flex min-h-11 items-center gap-1 font-bold text-accent-text focus-visible:[outline-style:solid] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus-ring"
        >
          <ArrowLeft aria-hidden="true" strokeWidth={2} className="size-4" />
          Projects
        </Link>
      </nav>

      <div className="flex flex-col gap-4">
        <div className="flex items-start justify-between gap-2">
          <h1 ref={p.headingRef} tabIndex={-1} className={cn(TITLE, "min-w-0 break-words outline-none")}>
            {title}
          </h1>
          <div className="flex shrink-0 items-center gap-2">
            <QuickAddButton />
            <Menu
              trigger={
                <Button variant="ghost" size="icon" aria-label="Project options">
                  <Ellipsis aria-hidden="true" strokeWidth={2} />
                </Button>
              }
            >
              {isOwner ? (
                <>
                  <MenuItem onSelect={p.onEditProject}>Edit details</MenuItem>
                  {sharing ? <MenuItem onSelect={() => setDialog("members")}>Members</MenuItem> : null}
                  {sharing ? <MenuItem onSelect={() => setDialog("chat")}>{chatItemLabel(unread)}</MenuItem> : null}
                  {statusActions(summary.status).map((a) => (
                    <MenuItem key={a.to} onSelect={() => void changeStatus(a.to)}>
                      {a.label}
                    </MenuItem>
                  ))}
                  <MenuSeparator />
                  <MenuItem destructive onSelect={() => setDialog("delete")}>
                    Delete project
                  </MenuItem>
                </>
              ) : (
                <>
                  <MenuItem onSelect={() => setDialog("chat")}>{chatItemLabel(unread)}</MenuItem>
                  <MenuSeparator />
                  <MenuItem destructive onSelect={() => setDialog("leave")}>
                    Leave project
                  </MenuItem>
                </>
              )}
            </Menu>
          </div>
        </div>
        {layout !== "list" ? (
          <p className="-mt-2.5 text-secondary">
            <span className="max-md:hidden">{others.length ? `${sharedWith(others)} · ` : ""}</span>
            <span className={cn(table && "md:hidden")}>{table ? "Table" : "Timeline"} · </span>
            {openCount} open
          </p>
        ) : (
        <div className="flex flex-wrap items-center gap-x-6 gap-y-2">
          <p className={LABEL_H}>
            {doneCount} of {total} done
          </p>
          <ProgressBar value={percentDone(doneCount, total)} label={`${title} progress`} className="basis-full md:shrink md:grow-0 md:basis-[320px]" />
          {summary.focusMinutes > 0 ? (
            <p className="text-sm leading-5 text-secondary">{focusText(summary.focusMinutes)} focused on this project</p>
          ) : null}
        </div>
        )}
      </div>

      {p.refreshFailure ? (
        <LoadError widget="this project" failure={p.refreshFailure} onRetry={p.onRetrySummary} retrying={p.summaryRetrying} variant="compact" />
      ) : null}

      {table ? (
        p.tasksState.status === "error" ? (
          <LoadError widget="this project's tasks" failure={p.tasksState.failure} onRetry={p.onRetryTasks} retrying={p.tasksRetrying} />
        ) : tasksReady ? (
          <ProjectTable
            summary={summary}
            tasks={tasks}
            shared={shared}
            toast={toast}
            onOpen={p.onEditTask}
            onDelete={(task) => (isRepeatRow(task) ? p.onDeleteRepeating(task) : p.onDeleteTask(task))}
            lead={
              <>
                {layoutTabs}
                <ScopeTabs all={false} onChange={() => router.push(projectsHref("active", "table", summary.project_id))} />
              </>
            }
          />
        ) : (
          <TableLoading />
        )
      ) : layout === "timeline" ? (
        p.tasksState.status === "error" ? (
          <LoadError widget="this project's tasks" failure={p.tasksState.failure} onRetry={p.onRetryTasks} retrying={p.tasksRetrying} />
        ) : tasksReady ? (
          <Timeline tasks={tasks} archived={summary.status === "archived"} shared={shared} toast={toast} lead={layoutTabs} onOpen={p.onEditTask} />
        ) : (
          <TableLoading />
        )
      ) : (
      <>
      <div className="-mt-2">{layoutTabs}</div>
      {/* FEAT-29: one column while the comments are open beside it, unless the screen has room for three. */}
      <div className="grid gap-8 desk:grid-cols-[minmax(0,1fr)_280px] desk:items-start desk:gap-12 max-[1699px]:group-has-[[data-comments-panel]]/page:grid-cols-[minmax(0,1fr)]">
        <SelectScope api={bulk}>
        <div className="flex min-w-0 flex-col gap-8">
          <SelectBar api={bulk} />
          {tasksReady && !bulk.on ? (
            <StarTabs
              id="project-stars"
              view={view}
              onChange={setView}
              starred={starredCount}
              everywhere={starredTasks.data?.filter(isStarredOpen).length}
            />
          ) : null}
          <StarPanel id="project-stars" view={view} className="flex min-w-0 flex-col gap-8">
          {view === "everywhere" ? (
            <StarredEverywhere query={starredTasks} onEdit={p.onEditTask} onStatusError={(m) => toast.error("Something Went Wrong", m)} />
          ) : starredOnly && tasksReady && starredCount === 0 ? (
            <StarEmpty />
          ) : (
          <>
          {tasksReady && !reordering ? <TagFilterBar api={tags} className="-mb-4" /> : null}
          {/* UX-08: also with none yet (not on an archived project), so the first repeating task can be added. */}
          {tasksReady && (starredOnly || tags.on ? shownRepeating.length > 0 : showRepeatingSection(repeating.length, summary.status)) ? (
            <RepeatingSection
              projectId={summary.project_id}
              rows={shownRepeating}
              sessions={summary.taskSessions}
              toast={toast}
              onNew={p.onNewRepeating}
              actions={{ onEdit: p.onEditTask, onFocus: focusOn, onDelete: p.onDeleteRepeating, onTicked: tickedRepeat }}
            />
          ) : null}

          {starredOnly && tasksReady && openInView.length === 0 ? null : (
          <section aria-labelledby="up-next-h">
            <div className="mb-2.5 flex flex-wrap items-center justify-between gap-x-4 gap-y-1">
              <div className="flex items-baseline gap-3">
                <h2 id="up-next-h" className={HEADING}>
                  Up next
                </h2>
                {tasksReady ? <span className="text-sm leading-5 text-secondary">{tags.on ? `${shownOpen.length} of ${openInView.length}` : shownOpen.length} open</span> : null}
              </div>
              {bulk.on ? (
                <SelectGroup api={bulk} rows={pickable} name="Up next" />
              ) : tasksReady && !reordering ? (
                <SortControl
                  api={sort}
                  onReorder={() => setReordering(true)}
                  tags={
                    <>
                      <TagFilterButton api={tags} />
                      <SelectButton api={bulk} />
                    </>
                  }
                  className="max-sm:basis-full"
                />
              ) : null}
            </div>
            {/* A new task isn't starred, so it would vanish from the Starred tab. */}
            {starredOnly || bulk.on ? null : (
              <InlineQuickAdd
                className="mb-3"
                projectId={summary.project_id}
                title={title}
                label="New task"
                placeholder="Add the next small step"
                submit={<Button type="submit">Add</Button>}
                tagFilter={tags}
                toast={toast}
              />
            )}
            {p.tasksState.status === "error" ? (
              <LoadError widget="this project's tasks" failure={p.tasksState.failure} onRetry={p.onRetryTasks} retrying={p.tasksRetrying} />
            ) : tasksReady ? (
              reordering ? (
                <ReorderPanel api={sort} onClose={() => setReordering(false)} />
              ) : shownOpen.length > 0 ? (
                <SortDnd api={sort} off={bulk.on}>
                  <PinnedList
                    sort={sort}
                    className="rounded-card border border-border bg-surface-raised"
                    tasks={shownOpen}
                    showAll={starredOnly || bulk.on}
                    row={(task) => (
                      <OpenTaskRow
                        key={task.task_id}
                        task={task}
                        now={now}
                        sessions={summary.taskSessions[task.task_id] ?? 0}
                        shared={shared}
                        onTicked={hold}
                        onStatusError={(m) => toast.error("Something Went Wrong", m)}
                        actions={{
                          onEdit: p.onEditTask,
                          onFocus: focusOn,
                          onAssign: shared && sharing ? p.onEditTask : undefined,
                          onDelete: p.onDeleteTask,
                        }}
                      />
                    )}
                  />
                </SortDnd>
              ) : openInView.length > 0 ? (
                <TagFilterEmpty />
              ) : (
                <ul className="rounded-card border border-border bg-surface-raised">
                  <li className={cn(TASK_ROW, "pl-4 text-secondary")}>{sort.picked ? SORT_COPY.empty : NOTHING_LEFT}</li>
                </ul>
              )
            ) : null}
          </section>
          )}

          {tasksReady && !starredOnly && shownDone.length > 0 ? <DoneSection done={shownDone} now={now} toast={toast} /> : null}
          </>
          )}
          </StarPanel>
        </div>
        </SelectScope>

        <ProjectAbout
          summary={summary}
          now={now}
          isOwner={isOwner}
          people={sharing ? people : null}
          unread={unread}
          toast={toast}
          onEdit={p.onEditProject}
          onManageMembers={() => setDialog("members")}
          onOpenChat={sharing ? () => setDialog("chat") : null}
          repeating={tasksReady ? repeating.length : 0}
        />
      </div>
      </>
      )}

      {dialog === "members" && (
        <MembersDialog projectId={summary.project_id} projectTitle={title} onClose={() => setDialog(null)} toast={toast} />
      )}
      {dialog === "chat" && (
        <ChatPanel projectId={summary.project_id} projectTitle={title} isOwner={isOwner} onClose={() => setDialog(null)} toast={toast} />
      )}
      <ConfirmDialog
        open={dialog === "delete"}
        onOpenChange={(o) => !o && setDialog(null)}
        title="Delete this project?"
        body="Its tasks go with it."
        subject={{ kind: "Project", name: title }}
        note={TRASH_NOTE}
        confirmLabel="Delete project"
        pending={deleteProject.isPending}
        onConfirm={() => void confirmDelete()}
      />
      <ConfirmDialog
        open={dialog === "leave"}
        onOpenChange={(o) => !o && setDialog(null)}
        title="Leave this project?"
        body="You will lose access to its tasks and chat until the owner adds you again. Tasks you were responsible for go back to the owner."
        subject={{ kind: "Project", name: title }}
        icon="leave"
        note={null}
        confirmLabel="Leave project"
        pending={leave.isPending}
        onConfirm={() => void confirmLeave()}
      />
    </>
  );
}

/** "Chat", or "Chat · 3 unread" (today's unread count, in words for screen readers too). */
function chatItemLabel(unread: number): string {
  return unread > 0 ? `Chat · ${unread > 99 ? "99+" : unread} unread` : "Chat";
}

function DoneSection({ done, now, toast }: { done: ITask[]; now: Date; toast: ToastLike }) {
  const [expanded, setExpanded] = useState(false);
  const view = doneView(done, expanded);
  return (
    <section aria-labelledby="done-h">
      <div className="mb-2.5 flex items-baseline justify-between">
        <h2 id="done-h" className={HEADING}>
          Done
        </h2>
        <span className="text-sm font-bold leading-5 text-success">{done.length} finished</span>
      </div>
      <ul className="rounded-card border border-border bg-surface-raised">
        {view.shown.map((task) => (
          <DoneTaskRow key={task.task_id} task={task} now={now} onStatusError={(m) => toast.error("Something Went Wrong", m)} />
        ))}
        {view.toggle ? (
          <li className={cn(TASK_ROW, "pl-4")}>
            <Button variant="text" aria-expanded={expanded} onClick={() => setExpanded((e) => !e)}>
              {view.toggle}
            </Button>
          </li>
        ) : null}
      </ul>
    </section>
  );
}

