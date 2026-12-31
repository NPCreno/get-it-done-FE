import type { ProjectsLayout } from "@/app/components/projects/projectCopy";

/** FEAT-27: a project opens in the view I last used for it, on this device. Boards are a page of their own. */
export type ProjectView = Exclude<ProjectsLayout, "boards">;

const key = (userId: string, projectId: string) => `gid:project-view:${userId}:${projectId}`;

export function readProjectView(userId: string, projectId: string): ProjectView {
  try {
    return window.localStorage.getItem(key(userId, projectId)) === "table" ? "table" : "list";
  } catch {
    return "list";
  }
}

export function writeProjectView(userId: string, projectId: string, view: ProjectView): void {
  try {
    if (view === "table") window.localStorage.setItem(key(userId, projectId), view);
    else window.localStorage.removeItem(key(userId, projectId));
  } catch {
    /* private mode: the address still says which view this is */
  }
}

/** The address wins over the view kept on this device. */
export const projectViewOf = (param: string | null | undefined, stored: ProjectView): ProjectView =>
  param === "table" || param === "list" ? param : stored;

export const projectHref = (projectId: string, view: ProjectView = "list") => `/projects/${encodeURIComponent(projectId)}?view=${view}`;
