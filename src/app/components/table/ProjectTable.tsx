"use client";
import { useCallback, useMemo, type ReactNode } from "react";
import { useNow } from "@/app/components/boards/BoardsView";
import { rowsForTab } from "@/app/components/projects/projectCopy";
import type { ProjectSummary } from "@/app/contracts/responses";
import type { ITask } from "@/app/interface/ITask";
import type { ToastController } from "@/hooks/toastController";
import { useProjectsOverview, useSessionUserId } from "@/lib/query/queries";
import { useTableView } from "@/lib/query/tableViews";
import { TABLE_COPY, projectTable } from "@/lib/tableView";
import { TaskTable } from "./TaskTable";

/** FEAT-27: the tasks of one project as a table, under the project page's heading. */
export function ProjectTable({
  summary,
  tasks,
  shared,
  toast,
  lead,
  onOpen,
  onDelete,
}: {
  summary: ProjectSummary;
  tasks: readonly ITask[];
  shared: boolean;
  toast: ToastController;
  lead: ReactNode;
  onOpen: (task: ITask) => void;
  onDelete: (task: ITask) => void;
}) {
  const me = useSessionUserId() ?? "";
  const now = useNow();
  const overview = useProjectsOverview();
  const [view, setView] = useTableView(projectTable(summary.project_id), useCallback(() => toast.error(TABLE_COPY.viewFailed), [toast]));
  const projects = useMemo(
    () => [{ project_id: summary.project_id, title: summary.title?.trim() || "Untitled project", color: summary.color }],
    [summary.project_id, summary.title, summary.color]
  );
  const archived = summary.status === "archived";
  const targets = useMemo(() => {
    if (archived || !overview.data) return [];
    const { projects: own, shared: others } = overview.data;
    return [...rowsForTab(own, "active"), ...rowsForTab(others, "active")].map((r) => ({
      project_id: r.project_id,
      title: r.title?.trim() || "Untitled project",
      color: r.color,
    }));
  }, [overview.data, archived]);
  return (
    <TaskTable
      tasks={tasks}
      view={view}
      onView={setView}
      projectId={summary.project_id}
      projects={projects}
      targets={targets}
      shared={shared}
      archived={archived}
      me={me}
      now={now}
      toast={toast}
      onOpen={onOpen}
      onDelete={onDelete}
      heading={() => null}
      lead={lead}
    />
  );
}
