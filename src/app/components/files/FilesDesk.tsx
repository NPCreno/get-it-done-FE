"use client";
import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { useRouter } from "next/navigation";
import { useQueryClient } from "@tanstack/react-query";
import { CircleAlert } from "lucide-react";
import ToastHost from "@/app/components/ToastHost";
import { LAYER } from "@/app/components/ui/layers";
import { Dialog } from "@/app/components/ui/overlay";
import type { ITask } from "@/app/interface/ITask";
import { useToastController } from "@/hooks/useToastController";
import { openComments } from "@/lib/commentsPanel";
import { addUploads, shareOf, uploads } from "@/lib/fileUploads";
import { filesText, sortFiles } from "@/lib/files";
import { addFilesTo, filesAskDone, hasFiles, jumpToFile, useFilesAsk, type FilesTarget } from "@/lib/filesPanel";
import { putFile, refreshFiles, useTaskFiles } from "@/lib/query/files";
import { qk } from "@/lib/query/keys";
import { useSessionUserId } from "@/lib/query/queries";
import { cn } from "@/lib/utils";
import { FilesList } from "./FilesList";
import { openTaskOf } from "./openTask";
import { Bar, RING, UploadsSaid, useUploads } from "./parts";

/** A task's id; `data-line` is also on the lines of a text and on the table's other lines. */
const TASK_ID = /^(task-)?[0-9a-f]{8}-[0-9a-f-]{27}$/i;
const ROWS = "[data-task-id], [data-line]";
/** The task row under the pointer, on the page itself. */
function rowAt(target: EventTarget | null): { el: HTMLElement; id: string } | null {
  const el = target instanceof Element ? target.closest<HTMLElement>(ROWS) : null;
  const id = el?.dataset.taskId ?? el?.dataset.line ?? "";
  return el && TASK_ID.test(id) && !el.closest('[role="dialog"], [data-comments-panel]') ? { el, id } : null;
}

/** What `FilesHost` loads: files dropped on rows, the uploads of tasks that aren't open, and a task's files as a list. */
export default function FilesDesk() {
  const userId = useSessionUserId() ?? "";
  const qc = useQueryClient();
  const router = useRouter();
  const toast = useToastController();
  const ask = useFilesAsk();
  const [over, setOver] = useState<DOMRect | null>(null);

  useEffect(() => {
    let timer = 0;
    const hold = (e: DragEvent) => {
      const row = hasFiles(e.dataTransfer) ? rowAt(e.target) : null;
      window.clearTimeout(timer);
      if (!row) return setOver(null);
      e.preventDefault();
      e.dataTransfer!.dropEffect = "copy";
      const r = row.el.getBoundingClientRect();
      setOver((was) => (was && was.top === r.top && was.left === r.left && was.height === r.height ? was : r));
      timer = window.setTimeout(() => setOver(null), 250);
    };
    const drop = (e: DragEvent) => {
      setOver(null);
      const row = hasFiles(e.dataTransfer) ? rowAt(e.target) : null;
      if (!row) return;
      e.preventDefault();
      // The row's own task, from the lists the page shows: "Open" needs its project.
      const task = qc
        .getQueriesData<unknown>({ queryKey: qk.tasks(userId) })
        .flatMap(([, list]) => (Array.isArray(list) ? (list as Partial<ITask>[]) : []))
        .find((t) => t.task_id === row.id);
      const title = task?.title ?? (row.el.querySelector("[data-row-title], [data-row-open]")?.textContent?.trim() || "this task");
      addFilesTo({ taskId: row.id, title, project_id: task?.project_id, template_id: task?.template_id ?? task?.repeat?.template_id }, [...e.dataTransfer!.files]);
    };
    window.addEventListener("dragover", hold);
    window.addEventListener("drop", drop);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener("dragover", hold);
      window.removeEventListener("drop", drop);
    };
  }, [qc, userId]);

  /** Added from a row: said once all of them are there. */
  const batches = useRef<{ ids: string[]; task: FilesTarget }[]>([]);
  const settle = useCallback(() => {
    const going = new Set(uploads.busy().map((u) => u.id));
    batches.current = batches.current.filter((b) => {
      if (b.ids.some((id) => going.has(id))) return true;
      const there = b.ids.filter((id) => uploads.arrived(id)).length;
      if (there) toast.success(`${filesText(there)} added`, undefined, { label: "Open", onAction: () => openTaskOf(b.task, router) });
      return false;
    });
  }, [router, toast]);
  useEffect(() => uploads.subscribe(settle), [settle]);

  useEffect(() => {
    if (ask?.kind !== "add") return;
    filesAskDone();
    const { task, files } = ask;
    const { ok, no } = sortFiles(files, Infinity);
    if (no.length) toast.error(`${filesText(no.length)} ${no.length === 1 ? "wasn't" : "weren't"} added`, no.slice(0, 3).map((r) => `${r.name}${r.why}`).join(" "));
    const added = addUploads(userId, ok, { taskId: task.taskId, task, inComment: false }, (file) => {
      putFile(qc, userId, task.taskId, file);
      refreshFiles(qc, userId);
    });
    if (added.length) batches.current.push({ ids: added.map((u) => u.id), task });
  }, [ask, qc, toast, userId]);

  useEffect(() => {
    const stay = (e: BeforeUnloadEvent) => uploads.busy().length && e.preventDefault();
    window.addEventListener("beforeunload", stay);
    return () => window.removeEventListener("beforeunload", stay);
  }, []);

  return (
    <>
      <ToastHost controller={toast} />
      {over ? (
        <div
          aria-hidden="true"
          style={{ top: over.top, left: over.left, width: over.width, height: over.height }}
          className={cn("pointer-events-none fixed flex items-center justify-end rounded-control border-2 border-dashed border-[color:var(--text-primary)] px-3", LAYER.popover)}
        >
          <b className="rounded-full bg-[var(--text-primary)] px-2.5 py-0.5 text-xs font-bold leading-4 text-[var(--surface-raised)]">Drop to attach</b>
        </div>
      ) : null}
      <Pill />
      {ask?.kind === "list" ? <ListDialog key={ask.n} task={ask.task} onClose={filesAskDone} /> : null}
    </>
  );
}

/** "Uploading 2 files · 60%", for tasks that aren't open. */
function Pill() {
  const router = useRouter();
  const all = useUploads();
  // Opening or closing a task tells the same listeners.
  const open = useSyncExternalStore(
    uploads.subscribe,
    () => [...new Set(all.map((u) => u.taskId))].filter(uploads.isShown).join(),
    () => ""
  );
  const mine = all.filter((u) => !open.split(",").includes(u.taskId));
  const busy = mine.filter((u) => u.state !== "failed");
  const one = busy[0] ?? mine[0];
  if (!one) return null;
  const share = shareOf(busy);
  const show = () =>
    one.inComment ? openComments({ taskId: one.taskId, title: one.task.title }) : openTaskOf({ taskId: one.taskId, ...one.task, openTask: (one.task as FilesTarget).openTask }, router);
  return (
    <>
      <button
        type="button"
        onClick={show}
        title={one.task.title}
        className={cn("fixed bottom-4 left-4 z-40 flex min-h-11 items-center gap-2 rounded-full bg-[var(--text-primary)] px-4 text-[13px] font-semibold leading-5 text-[var(--surface-raised)] shadow-overlay max-md:bottom-[calc(76px+env(safe-area-inset-bottom))]", RING)}
      >
        {busy.length ? (
          <>
            Uploading {filesText(busy.length)} · <span className="tabular-nums">{Math.round(share * 100)}%</span>
            <Bar up={{ ...one, name: filesText(busy.length), progress: share }} className="w-12 [&>span]:!bg-[var(--surface-raised)] !bg-[color:color-mix(in_srgb,var(--surface-raised)_35%,transparent)]" />
          </>
        ) : (
          <>
            <CircleAlert aria-hidden="true" strokeWidth={2} className="size-4" />
            {filesText(mine.length)} couldn&apos;t upload
          </>
        )}
      </button>
      <UploadsSaid />
    </>
  );
}

function ListDialog({ task, onClose }: { task: FilesTarget; onClose: () => void }) {
  const router = useRouter();
  const { data, isError } = useTaskFiles(task.taskId);
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()} title={data ? `${filesText(data.files.length)} on this task` : "Files"} description={task.title} className="p-4">
      {data ? (
        <FilesList
          heading={false}
          files={data.files}
          hint="Click a file to open the task or the comment it is in."
          onPick={(f) => {
            onClose();
            // Once the dialog has given the focus back.
            window.setTimeout(() => {
              if (f.comment_id) return openComments({ taskId: task.taskId, title: task.title, commentId: f.comment_id, openTask: task.openTask });
              jumpToFile(task.taskId, f.id);
              openTaskOf(task, router);
            }, 0);
          }}
        />
      ) : (
        <p role="status" className="py-4 text-sm leading-5 text-secondary">
          {isError ? "Couldn't load the files. Please try again." : "Loading…"}
        </p>
      )}
    </Dialog>
  );
}
