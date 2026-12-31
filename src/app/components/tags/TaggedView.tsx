"use client";
import { useMemo } from "react";
import Link from "next/link";
import LoadError from "@/app/components/LoadError";
import { SelectBar, SelectButton, SelectGroup, SelectScope } from "@/app/components/bulk/SelectParts";
import { useBulkSelect } from "@/app/components/bulk/useBulkSelect";
import ToastHost from "@/app/components/ToastHost";
import LoadingPage from "@/app/components/loader";
import { StarredRow, useHeld } from "@/app/components/stars/StarredEverywhere";
import TaskEditorDialog from "@/app/components/tasks/TaskEditorDialog";
import { TaskToastContext } from "@/app/components/tasks/useTaskDone";
import { useTaskEditor } from "@/app/components/tasks/useTaskEditor";
import { useToastController } from "@/hooks/useToastController";
import { loadStateOf } from "@/lib/query/loadState";
import { useProjects } from "@/lib/query/queries";
import { useTaggedTasks, useTags } from "@/lib/query/tags";
import { groupByProject } from "@/lib/stars";
import { taggedSummary } from "@/lib/tags";

const TITLE = "font-head [font-weight:var(--w-head)] text-[28px] leading-[34px] tracking-[-.015em] md:text-[34px] md:leading-10";
const never = () => false;

/** FEAT-26 "Tagged #errand": every unfinished task with the tag, grouped by project. Opened by a count in Settings › Tags. */
export default function TaggedView({ tagId }: { tagId: string }) {
  const toast = useToastController();
  const editor = useTaskEditor(toast);
  const projects = useProjects();
  const { known, tags } = useTags();
  const tag = tags.find((t) => t.id === tagId);
  const query = useTaggedTasks(tagId);
  const state = loadStateOf(query, never);
  const [held, hold] = useHeld();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const now = useMemo(() => new Date(), [query.dataUpdatedAt]);
  // A repeating task whose copy of today is done goes on, so it stays.
  const rows = useMemo(
    () => (query.data ?? []).filter((t) => t.status !== "Complete" || held.has(t.task_id) || t.repeat?.done_today),
    [query.data, held]
  );
  const bulk = useBulkSelect({ rows: rows.filter((t) => t.status !== "Complete" || !!t.repeat), toast });
  const gone = state.status === "error" && state.failure.status === 404;

  return (
    <TaskToastContext.Provider value={toast}>
      <ToastHost controller={toast} />
      <SelectScope api={bulk}>
      <div className="mx-auto flex w-full max-w-[760px] flex-col gap-6 font-body text-base leading-6">
        <div className="flex flex-col gap-1">
          <Link
            href="/profileSettings#tags"
            className="inline-flex min-h-11 items-center self-start text-sm font-bold leading-5 text-accent-text underline underline-offset-2 focus-visible:[outline-style:solid] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus-ring"
          >
            ‹ Settings › Tags
          </Link>
          <h1 className={`${TITLE} break-words`}>{tag ? `Tagged #${tag.name}` : gone || known ? "Tag not found" : "Tagged"}</h1>
          {state.status === "ready" ? (
            <div className="flex items-center justify-between gap-3">
              <p className="text-sm leading-5 text-secondary">{taggedSummary(rows)}</p>
              {rows.length ? <SelectButton api={bulk} /> : null}
            </div>
          ) : null}
        </div>
        <SelectBar api={bulk} />

        {gone ? (
          <p className="text-secondary">It may have been deleted or merged into another tag.</p>
        ) : state.status === "error" ? (
          <LoadError widget="these tasks" failure={state.failure} onRetry={() => void query.refetch()} retrying={query.isFetching} />
        ) : state.status === "loading" ? (
          <LoadingPage variant="inline" />
        ) : rows.length === 0 ? (
          <p className="text-secondary">No unfinished task has this tag.</p>
        ) : (
          groupByProject(rows).map((g) => (
            <section key={g.key} aria-labelledby={`tagged-g-${g.key}`} className="flex flex-col gap-1.5">
              <div className="flex items-center justify-between gap-3 px-1">
                <h2 id={`tagged-g-${g.key}`} className="font-body text-[13px] font-semibold leading-5 text-secondary">
                  {g.title} · {g.rows.length}
                </h2>
                <SelectGroup api={bulk} rows={g.rows.filter((t) => bulk.selectable(t.task_id))} name={g.title} />
              </div>
              <ul className="rounded-card border border-border bg-surface-raised">
                {g.rows.map((t) => (
                  <StarredRow
                    key={t.task_id}
                    task={t}
                    now={now}
                    onEdit={(task) => editor.open({ mode: "update", task })}
                    onTicked={hold}
                    onStatusError={(m) => toast.error("Something Went Wrong", m)}
                  />
                ))}
              </ul>
            </section>
          ))
        )}
      </div>
      </SelectScope>
      <TaskEditorDialog editor={editor} projects={projects.data ?? []} />
    </TaskToastContext.Provider>
  );
}
