import { taskHref } from "@/app/components/search/searchModel";
import { rowOf } from "@/lib/commentsPanel";
import type { FilesTarget } from "@/lib/filesPanel";

/** Opens a task from elsewhere: as its row does when it is on the page, else through its address. */
export function openTaskOf(t: FilesTarget, router: { push: (href: string) => void }): void {
  const row = rowOf(t.taskId)?.querySelector<HTMLElement>("[data-row-open]");
  if (t.openTask) t.openTask();
  else if (row) row.click();
  else router.push(taskHref({ task_id: t.taskId, project_id: t.project_id ?? null, template_id: t.template_id ?? null }));
}
