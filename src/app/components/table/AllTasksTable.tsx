"use client";
import { useCallback, useMemo, useRef, useState, type ReactNode } from "react";
import { useQuery } from "@tanstack/react-query";
import LoadError from "@/app/components/LoadError";
import { useNow } from "@/app/components/boards/BoardsView";
import { rowsForTab, type ProjectTab } from "@/app/components/projects/projectCopy";
import RecurringDeleteConfirm from "@/app/components/tasks/RecurringDeleteConfirm";
import TaskDeleteConfirm from "@/app/components/tasks/TaskDeleteConfirm";
import TaskEditorDialog from "@/app/components/tasks/TaskEditorDialog";
import { TaskToastContext } from "@/app/components/tasks/useTaskDone";
import { useTaskDelete } from "@/app/components/tasks/useTaskDelete";
import { useTaskEditor } from "@/app/components/tasks/useTaskEditor";
import type { ProjectsOverview } from "@/app/contracts/responses";
import type { ITask } from "@/app/interface/ITask";
import type { useToastController } from "@/hooks/useToastController";
import { boardReadOnly } from "@/lib/boards";
import { useBoardTasks } from "@/lib/query/boards";
import { loadStateOf } from "@/lib/query/loadState";
import { useProjects, useSessionUserId } from "@/lib/query/queries";
import { upcomingSpec } from "@/lib/query/specs";
import { useTableView } from "@/lib/query/tableViews";
import { ALL_TIME_WINDOW } from "@/lib/query/window";
import { isRepeatRow, repeatDeleteCopy } from "@/lib/repeating";
import { ALL_TABLE, TABLE_COPY, allSubtitle, oneRowPerSeries } from "@/lib/tableView";
import { TableLoading } from "./TableLoading";
import { TaskTable, type TableCounts } from "./TaskTable";

const never = () => false;
const TAB_NOTE: Record<ProjectTab, string> = { active: "", finished: "Finished projects · ", archived: "Archived projects · " };

/** The same array for as long as its items are the same. */
function useSame<T>(items: T[]): T[] {
  const [kept, setKept] = useState(items);
  if (kept.length === items.length && kept.every((x, i) => x === items[i])) return kept;
  setKept(items);
  return items;
}

/** FEAT-27: one table with the tasks of every project of the tab, and (on Active) my tasks without a project. */
export default function AllTasksTable({
  data,
  tab,
  toast,
  lead,
  titleClass,
}: {
  data: ProjectsOverview;
  tab: ProjectTab;
  toast: ReturnType<typeof useToastController>;
  lead: ReactNode;
  titleClass: string;
}) {
  const me = useSessionUserId() ?? "";
  const now = useNow();
  const headingRef = useRef<HTMLHeadingElement>(null);
  const editor = useTaskEditor(toast);
  const taskDelete = useTaskDelete(toast, editor, headingRef);
  const editorProjects = useProjects();
  const [view, setView] = useTableView(ALL_TABLE, useCallback(() => toast.error(TABLE_COPY.viewFailed), [toast]));

  const projects = useMemo(
    () =>
      [...rowsForTab(data.projects, tab), ...rowsForTab(data.shared, tab)].map((r) => ({
        project_id: r.project_id,
        title: r.title?.trim() || "Untitled project",
        color: r.color,
      })),
    [data, tab]
  );
  const queries = useBoardTasks(useMemo(() => projects.map((p) => p.project_id), [projects]));
  const loose = useQuery({ ...upcomingSpec(me, ALL_TIME_WINDOW), enabled: !!me && tab === "active" });
  const all = tab === "active" ? [...queries, loose] : queries;
  const broken = all.filter((q) => q.isError && !q.data);
  const failure = broken.map((q) => loadStateOf(q, never)).find((s) => s.status === "error")?.failure;
  const loading = all.some((q) => !q.data && !q.isError);

  const lists = useSame(queries.map((q) => q.data));
  const looseTasks = tab === "active" ? loose.data : undefined;
  const tasks = useMemo(
    () => [...lists.flatMap((l): ITask[] => l ?? []), ...oneRowPerSeries((looseTasks ?? []).filter((t) => !t.project_id))],
    [looseTasks, lists]
  );
  const shared = useMemo(
    () => rowsForTab(data.shared, tab).length > 0 || tasks.some((t) => t.project_id && (t.assignee_id || (t.user_id && t.user_id !== me))),
    [data.shared, tab, tasks, me]
  );
  const archived = boardReadOnly(tab);

  const heading = ({ shown, open }: TableCounts) => (
    <div className="flex flex-col gap-1.5">
      <h1 ref={headingRef} tabIndex={-1} className={`${titleClass} outline-none`}>
        {TABLE_COPY.allProjects}
      </h1>
      <p className="text-secondary">
        {TAB_NOTE[tab]}
        <span className="max-md:hidden">{allSubtitle(shown, view.group)}</span>
        <span className="md:hidden">
          {TABLE_COPY.tab} · {open} open
        </span>
      </p>
    </div>
  );

  return (
    <TaskToastContext.Provider value={toast}>
      {failure ? (
        <LoadError
          widget={broken.length === all.length ? "your tasks" : "some of your tasks"}
          failure={failure}
          onRetry={() => broken.forEach((q) => void q.refetch())}
          retrying={broken.some((q) => q.isFetching)}
          variant="compact"
        />
      ) : null}
      {loading ? (
        <div className="flex flex-col gap-4">
          <h1 className={titleClass}>{TABLE_COPY.allProjects}</h1>
          <div className="flex flex-wrap items-center gap-3">{lead}</div>
          <TableLoading />
        </div>
      ) : (
        <TaskTable
          tasks={tasks}
          view={view}
          onView={setView}
          projectId={null}
          projects={projects}
          targets={archived ? [] : projects}
          shared={shared}
          archived={archived}
          me={me}
          now={now}
          toast={toast}
          onOpen={(task) => editor.open({ mode: "update", task })}
          onDelete={(task) =>
            isRepeatRow(task)
              ? taskDelete.requestRecurringDelete(task.repeat.template_id, task.task_id, task.title, repeatDeleteCopy(task))
              : taskDelete.requestDelete(task.task_id, task.title)
          }
          heading={heading}
          lead={lead}
        />
      )}
      <TaskEditorDialog editor={editor} projects={editorProjects.data ?? []} />
      <TaskDeleteConfirm flow={taskDelete} />
      <RecurringDeleteConfirm flow={taskDelete} />
    </TaskToastContext.Provider>
  );
}
