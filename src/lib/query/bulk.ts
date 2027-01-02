import type { QueryClient, QueryKey } from "@tanstack/react-query";
import { deleteTaskApi, moveTask, setTaskAssignee, setTaskStar, setTaskTags, updateTaskApi, updateTaskStatus } from "@/app/api/taskRequests";
import { restoreTrashItem } from "@/app/api/trashRequests";
import type { TaskPriority, TaskStatus } from "@/app/contracts/enums";
import type { Tag } from "@/app/contracts/responses";
import { trashIdOf } from "@/app/contracts/trash";
import type { ITask } from "@/app/interface/ITask";
import type { ApiFailure, ApiResult } from "@/lib/apiClient";
import { seriesOf } from "@/lib/stars";
import { dayOf, startOn } from "@/lib/timeline";
import { tagKey, tagsOfRow } from "@/lib/tags";
import { gatedInvalidate, invalidationsFor } from "./invalidation";
import { qk } from "./keys";
import { TASK_DATA_KEY } from "./mutations";
import { failureOf, must } from "./unwrap";

/** FEAT-28 bulk actions: the query layer. One change per task over the routes a single task uses. */

export interface BulkItem {
  task: ITask;
  /** Drawn at once: the new fields, or null when the task leaves every list. Left out, nothing is drawn before the refetch. */
  patch?: Partial<ITask> | null;
  /** FEAT-22: a star belongs to every copy of the series. */
  series?: string | null;
  send: () => Promise<ApiResult<unknown>>;
  /** The change that takes this one back; `data` is the server's answer. */
  undo?: (data: unknown) => BulkItem | null;
}

export interface BulkOutcome {
  ok: { item: BulkItem; data: unknown }[];
  failed: BulkItem[];
  /** The first failure. */
  failure: ApiFailure | null;
}

/** Five at a time, so 200 tasks don't reach the server as one burst. */
export const BULK_AT_ONCE = 5;

type Rows = ITask[];
const isRows = (d: unknown): d is Rows => Array.isArray(d) && d.every((t) => typeof t?.task_id === "string");
/** The project of a project's task list (`["u", id, "tasks", "project", projectId, …]`). */
const projectOf = (key: QueryKey): string | null => (key[3] === "project" ? String(key[4]) : null);

/** A cached list with the changes drawn. A moved task leaves its old project's list and goes to the top of its new one. */
export function drawBulk(key: QueryKey, list: Rows, items: readonly BulkItem[]): Rows {
  const byId = new Map(items.map((i) => [i.task.task_id, i]));
  const bySeries = new Map(items.flatMap((i) => (i.series ? [[i.series, i] as const] : [])));
  const project = projectOf(key);
  const out: Rows = [];
  for (const t of list) {
    const item = byId.get(t.task_id) ?? bySeries.get(seriesOf(t) ?? "");
    if (!item || item.patch === undefined) out.push(t);
    else if (item.patch !== null && !(project && item.patch.project_id !== undefined && item.patch.project_id !== project)) out.push({ ...t, ...item.patch });
  }
  if (!project) return out;
  const landed = items.filter((i) => i.patch?.project_id === project && !out.some((t) => t.task_id === i.task.task_id));
  return [...landed.map((i) => ({ ...i.task, ...i.patch })), ...out];
}

/** `now` with the rows of `ids` as they were in `before`, each under the row it was under. */
export function putBack(now: Rows, before: Rows, ids: ReadonlySet<string>): Rows {
  const out = now.filter((t) => !ids.has(t.task_id));
  before.forEach((t, i) => {
    if (!ids.has(t.task_id)) return;
    let at = 0;
    for (let j = i - 1; j >= 0; j--) {
      const k = out.findIndex((x) => x.task_id === before[j].task_id);
      if (k >= 0) {
        at = k + 1;
        break;
      }
    }
    out.splice(at, 0, t);
  });
  return out;
}

/**
 * Sends every change and never rejects: what failed is in the answer, and is drawn as it was before. All of it is one
 * mutation, so the lists are refetched once, at the end.
 */
export function runBulk(qc: QueryClient, userId: string, items: readonly BulkItem[]): Promise<BulkOutcome> {
  let before: [QueryKey, Rows][] = [];
  return qc
    .getMutationCache()
    .build<BulkOutcome, Error, void, void>(qc, {
      mutationKey: TASK_DATA_KEY,
      // Offline every task fails at once and can be tried again, instead of waiting unseen.
      networkMode: "always",
      onMutate: async () => {
        await qc.cancelQueries({ queryKey: qk.tasks(userId) });
        before = qc.getQueriesData({ queryKey: qk.tasks(userId) }).filter((e): e is [QueryKey, Rows] => isRows(e[1]));
        for (const [key, list] of before) qc.setQueryData(key, drawBulk(key, list, items));
      },
      mutationFn: async () => {
        const queue = [...items];
        const out: BulkOutcome = { ok: [], failed: [], failure: null };
        const worker = async () => {
          for (let item = queue.shift(); item; item = queue.shift()) {
            try {
              out.ok.push({ item, data: must(await item.send()).data });
            } catch (e) {
              out.failed.push(item);
              out.failure ??= failureOf(e);
            }
          }
        };
        await Promise.all(Array.from({ length: Math.min(BULK_AT_ONCE, items.length) }, worker));
        if (out.failed.length) {
          const ids = new Set(out.failed.map((i) => i.task.task_id));
          for (const [key, was] of before) qc.setQueryData<Rows>(key, (now) => (now ? putBack(now, was, ids) : now));
        }
        return out;
      },
      onSettled: () => {
        // Not awaited: the answer shows before the lists have come again.
        void gatedInvalidate(qc, TASK_DATA_KEY, invalidationsFor("task", userId));
      },
    })
    .execute();
}

// ------------------------------------------------------------------ the changes

const statusItem = (task: ITask, to: TaskStatus, back: TaskStatus): BulkItem => ({
  task,
  patch: { status: to },
  send: () => updateTaskStatus(task.task_id, to),
  undo: () => statusItem(task, back, to),
});
/** As a single task's Undo: it goes back to Pending. */
export const doneItem = (task: ITask) => statusItem(task, "Complete", "Pending");

/** FEAT-33: a task keeps its length, so its start moves as many days as its due date. */
function startFor(task: ITask, due: string | null): string | null {
  if (!task.start_date || !task.due_date || !due) return null;
  const by = dayOf(due) - dayOf(task.due_date);
  return startOn(dayOf(task.start_date) + by);
}

/** Null when the date is that already. A task late only because of its old date isn't late any more. */
export function dueItem(task: ITask, due_date: string | null): BulkItem | null {
  return datesItem(task, { due_date, start_date: startFor(task, due_date) });
}

/** FEAT-33: both days at once. Null when nothing changes. */
export function datesItem(task: ITask, { due_date, start_date }: { due_date: string | null; start_date: string | null }): BulkItem | null {
  const was = { due_date: task.due_date ?? null, start_date: task.start_date ?? null, status: task.status };
  const startSame = start_date === was.start_date || (!!start_date && !!was.start_date && Date.parse(start_date) === Date.parse(was.start_date));
  const same = due_date === was.due_date || (!!due_date && !!was.due_date && Date.parse(due_date) === Date.parse(was.due_date));
  if (same && startSame) return null;
  // Without a start on either side the start isn't sent.
  const starts = !!start_date || !!was.start_date;
  const item = (to: typeof was, back: typeof was): BulkItem => ({
    task,
    patch: { due_date: to.due_date, status: to.status, ...(starts ? { start_date: to.start_date } : {}) },
    send: () => updateTaskApi(task.task_id, { due_date: to.due_date, ...(starts ? { start_date: to.start_date } : {}), ...(was.status === "Overdue" ? { status: to.status } : {}) }),
    undo: () => item(back, to),
  });
  return item({ due_date, start_date, status: was.status === "Overdue" ? "Pending" : was.status }, was);
}

/** FEAT-34 */
export const renameItem = (task: ITask, title: string): BulkItem => ({
  task,
  patch: { title },
  send: () => updateTaskApi(task.task_id, { title }),
  undo: () => renameItem({ ...task, title }, task.title),
});

export const priorityItem = (task: ITask, priority: TaskPriority): BulkItem => ({
  task,
  patch: { priority },
  send: () => updateTaskApi(task.task_id, { priority }),
  undo: () => priorityItem({ ...task, priority }, task.priority),
});

export function tagsItem(task: ITask, names: readonly string[], tags: readonly Tag[]): BulkItem {
  const was = tagsOfRow(task, tags).map((t) => t.name);
  const item = (to: readonly string[], back: readonly string[]): BulkItem => ({
    task,
    patch: { tags: tags.filter((t) => to.some((n) => tagKey(n) === tagKey(t.name))).map((t) => t.id) },
    send: () => setTaskTags(task.task_id, [...to]),
    undo: () => item(back, to),
  });
  return item(names, was);
}

export const starItem = (task: ITask, to: boolean): BulkItem => ({
  task,
  patch: { starred: to },
  series: seriesOf(task),
  send: () => setTaskStar(task.task_id, to),
  undo: () => starItem(task, !to),
});

/** The server clears the assignee of a moved task, so Undo gives it back too. */
export function moveItem(task: ITask, to: { project_id: string; title: string } | null): BulkItem {
  const id = task.task_id;
  return {
    task,
    patch: { project_id: to?.project_id ?? null, project_title: to?.title ?? null, assignee_id: null, assignee_username: null },
    send: () => moveTask(id, { projectId: to?.project_id ?? null }),
    undo: () => ({
      task,
      patch: { project_id: task.project_id, project_title: task.project_title, assignee_id: task.assignee_id, assignee_username: task.assignee_username },
      send: async () => {
        const moved = await moveTask(id, { projectId: task.project_id });
        return moved.ok && task.assignee_id ? setTaskAssignee(id, task.assignee_id) : moved;
      },
    }),
  };
}

export const assignItem = (task: ITask, who: { id: string; name: string } | null): BulkItem => ({
  task,
  patch: { assignee_id: who?.id ?? null, assignee_username: who?.name ?? null },
  send: () => setTaskAssignee(task.task_id, who?.id ?? null),
  undo: () => assignItem(task, task.assignee_id ? { id: task.assignee_id, name: task.assignee_username ?? "" } : null),
});

export const deleteItem = (task: ITask): BulkItem => ({
  task,
  patch: null,
  send: () => deleteTaskApi(task.task_id),
  undo: (data) => {
    const trashId = trashIdOf(data);
    return trashId ? { task, send: () => restoreTrashItem(trashId) } : null;
  },
});
