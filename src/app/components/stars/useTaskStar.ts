"use client";
import { useCallback, useContext, type KeyboardEvent } from "react";
import { openComments } from "@/lib/commentsPanel";
import { openLinkPicker } from "@/lib/linksPanel";
import { useSharingEnabled } from "@/lib/sharing";
import { TaskToastContext } from "@/app/components/tasks/useTaskDone";
import type { ITask } from "@/app/interface/ITask";
import { isUserFacing } from "@/lib/apiClient";
import { useSetTaskStar } from "@/lib/query/stars";
import { failureOf } from "@/lib/query/unwrap";
import { STAR_COPY, STAR_TOAST_MS, seriesOf } from "@/lib/stars";

export type StarTask = Pick<ITask, "task_id" | "title" | "status" | "starred" | "template_id" | "repeat"> & Partial<Pick<ITask, "links" | "project_id">>;

/**
 * What had the focus when a star was last changed. Starring moves its row in the list, and the browser drops the
 * focus of an element that moves, so the list gives it back (`useStarSlide`); if the row left the list, the
 * selected tab takes it (`StarTabs`).
 */
export const starFocus: { el: HTMLElement | null } = { el: null };

/** Star or unstar a task: it shows at once, the page's toast says so with Undo, and a failure offers Retry. */
export function useTaskStar(task: StarTask, shown: boolean = !!task.starred) {
  const toast = useContext(TaskToastContext);
  const { mutateAsync } = useSetTaskStar(task.task_id);
  const { task_id, status, title, links, project_id } = task;
  const comments = useSharingEnabled();
  const templateId = seriesOf(task);

  const run = useCallback(
    (to: boolean, quiet = false) => {
      const active = document.activeElement as HTMLElement | null;
      starFocus.el = active && active !== document.body ? active : null;
      if (!quiet)
        toast?.show(
          {
            title: to ? (status === "Complete" ? STAR_COPY.onDone : STAR_COPY.on) : STAR_COPY.off,
            tone: "success",
            action: { label: "Undo", onAction: () => run(!to, true) },
          },
          { displayMs: STAR_TOAST_MS }
        );
      // The row may be gone by then (unstarred on the Starred tab): the promise settles regardless.
      void mutateAsync({ taskId: task_id, templateId, to }).catch((error: unknown) => {
        const failure = failureOf(error);
        if (!isUserFacing(failure)) {
          if (!quiet) toast?.close();
          return;
        }
        const retry = { label: "Retry", onAction: () => run(to, quiet) };
        if (failure.kind === "network" || failure.kind === "timeout")
          toast?.show({ title: to ? STAR_COPY.onFailed : STAR_COPY.offFailed, tone: "error", action: retry });
        else toast?.failure(failure, retry);
      });
    },
    [toast, mutateAsync, task_id, templateId, status]
  );

  const toggle = useCallback(() => run(!shown), [run, shown]);

  /** `S` (star), `C` (FEAT-29 comments) and `L` (FEAT-32 links) anywhere on the row, except while typing or inside an open menu. */
  const onKeyDown = useCallback(
    (e: KeyboardEvent<HTMLElement>) => {
      const key = e.key.toLowerCase();
      if ((key !== "s" && !((key === "c" || (key === "l" && !e.shiftKey)) && comments)) || e.altKey || e.ctrlKey || e.metaKey || e.repeat || e.defaultPrevented) return;
      const target = e.target as HTMLElement;
      if (!e.currentTarget.contains(target)) return; // a menu or dialog drawn elsewhere on the page
      if (target.closest("input, textarea, select, [contenteditable=true]")) return;
      e.preventDefault();
      if (key === "c") openComments({ taskId: task_id, title });
      else if (key === "l") openLinkPicker([{ task_id, title, links, project_id }], "after");
      else toggle();
    },
    [toggle, comments, task_id, title, links, project_id]
  );

  return { starred: shown, toggle, onKeyDown };
}
