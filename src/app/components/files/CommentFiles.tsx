"use client";
import { useEffect, useRef, useState, type ClipboardEvent } from "react";
import dynamic from "next/dynamic";
import { X } from "lucide-react";
import { FILE_LIMITS, type CommentFile } from "@/app/contracts/files";
import type { TaskTimeline } from "@/app/contracts/responses";
import { addUploads, cancelUpload, retryUpload, uploads, type Upload } from "@/lib/fileUploads";
import { ACCEPT, isImage, pastedName, sizeText, sortFiles, type Rejected } from "@/lib/files";
import { hasFiles, pickFiles } from "@/lib/filesPanel";
import { cn } from "@/lib/utils";
import { ImageBlock } from "./ImageBlock";
import { RejectedFiles } from "./Messages";
import { Badge, Bar, FileCard, RING, UploadsSaid, pictureSrc, useUploads } from "./parts";

const LargeView = dynamic(() => import("./LargeView"), { ssr: false });

/** FEAT-31: what was sent with a comment, under its words. */
export function CommentFiles({ files }: { files: readonly CommentFile[] }) {
  const [viewing, setViewing] = useState<string | null>(null);
  const box = useRef<HTMLDivElement>(null);
  if (!files.length) return null;
  const close = () => {
    box.current?.querySelector<HTMLElement>(`[data-file-block="${CSS.escape(viewing ?? "")}"] [data-file-open]`)?.focus();
    setViewing(null);
  };
  return (
    <div ref={box} className="flex flex-col gap-1 pt-1">
      {files.map((f) => (
        <div key={f.id} data-file-block={f.id}>
          {isImage(f.mime) ? <ImageBlock file={f} compact onOpen={() => setViewing(f.id)} /> : <FileCard file={f} />}
        </div>
      ))}
      {viewing ? <LargeView images={files.filter((f) => isImage(f.mime))} id={viewing} onMove={setViewing} onClose={close} /> : null}
    </div>
  );
}

type Waiting = { id: string; file?: CommentFile };
type InBox = { id: string; up: Upload; file: null } | { id: string; up: null; file: CommentFile };
/** What waits in each task's box, while this page is open. */
const boxes = new Map<string, readonly Waiting[]>();
const NOTHING: readonly Waiting[] = [];

/** The files in the comment box: they upload at once and go with the comment. */
export function useCommentFiles(task: TaskTimeline["task"], me: string) {
  const taskId = task.task_id;
  const box = useRef<HTMLDivElement>(null);
  const all = useUploads();
  const [list, setList] = useState<readonly Waiting[]>(() => boxes.get(taskId) ?? NOTHING);
  const [rejected, setRejected] = useState<Rejected[]>([]);
  const [over, setOver] = useState(false);
  useEffect(() => uploads.show(taskId), [taskId]);

  const put = (next: readonly Waiting[]) => {
    if (next.length) boxes.set(taskId, next);
    else boxes.delete(taskId);
    setList(next);
  };
  const items = list.flatMap((w): InBox[] => {
    const up = all.find((u) => u.id === w.id);
    const file = w.file ?? uploads.arrived(w.id);
    return up ? [{ id: w.id, up, file: null }] : file ? [{ id: w.id, up: null, file }] : [];
  });
  const add = (picked: readonly File[]) => {
    const now = new Date();
    const named = picked.map((f) => (pastedName(f.name, now) === f.name ? f : new File([f], pastedName(f.name, now), { type: f.type })));
    const { ok, no } = sortFiles(named, FILE_LIMITS.perComment - items.length, FILE_LIMITS.perComment);
    setRejected(no);
    const added = addUploads(me, ok, { taskId, task: { title: task.title, project_id: task.project_id, template_id: task.template_id }, inComment: true }, () => undefined);
    put([...items.map(({ id, file }) => ({ id, ...(file ? { file } : {}) })), ...added.map((u) => ({ id: u.id }))]);
  };

  // Dropped anywhere on the panel.
  const latest = useRef(add);
  useEffect(() => {
    latest.current = add;
  });
  useEffect(() => {
    const panel = box.current?.closest<HTMLElement>("[data-comments-panel]");
    if (!panel) return;
    let timer = 0;
    const hold = (e: DragEvent) => {
      if (!hasFiles(e.dataTransfer)) return;
      e.preventDefault();
      e.dataTransfer!.dropEffect = "copy";
      setOver(true);
      window.clearTimeout(timer);
      timer = window.setTimeout(() => setOver(false), 250);
    };
    const drop = (e: DragEvent) => {
      if (!hasFiles(e.dataTransfer)) return;
      e.preventDefault();
      window.clearTimeout(timer);
      setOver(false);
      latest.current([...e.dataTransfer!.files]);
    };
    panel.addEventListener("dragover", hold);
    panel.addEventListener("drop", drop);
    return () => {
      window.clearTimeout(timer);
      panel.removeEventListener("dragover", hold);
      panel.removeEventListener("drop", drop);
    };
  }, []);

  return {
    box,
    items,
    over,
    rejected,
    dismiss: () => setRejected([]),
    /** Something isn't there yet, or failed. */
    waiting: items.some((i) => i.up),
    ready: items.flatMap((i) =>
      i.file ? [{ id: i.file.id, name: i.file.name, mime: i.file.mime, bytes: i.file.bytes, width: i.file.width, height: i.file.height }] : []
    ),
    pick: async () => add(await pickFiles({ accept: ACCEPT })),
    onPaste: (e: ClipboardEvent) => {
      if (!e.clipboardData.files.length || e.clipboardData.getData("text/plain")) return;
      e.preventDefault();
      add([...e.clipboardData.files]);
    },
    remove: (id: string) => {
      cancelUpload(id);
      put(list.filter((w) => w.id !== id));
    },
    clear: () => {
      put(NOTHING);
      setRejected([]);
    },
    refill: (files: readonly CommentFile[]) => files.length && put([...files.map((file) => ({ id: file.id, file })), ...list]),
  };
}

const SMALL = cn("absolute -right-2 -top-2 grid size-6 place-items-center rounded-full bg-[var(--text-primary)] text-[var(--surface-raised)] before:absolute before:-inset-2.5 before:content-['']", RING);

/** Over the words, in the box. */
export function CommentTray({ files }: { files: ReturnType<typeof useCommentFiles> }) {
  const { items, over, rejected } = files;
  return (
    <>
      {rejected.length ? (
        <div className="p-2 pb-0">
          <RejectedFiles items={rejected} onClose={files.dismiss} />
        </div>
      ) : null}
      {over ? (
        <p aria-hidden="true" className="m-2 mb-0 rounded-[10px] border-2 border-dashed border-[color:var(--text-primary)] bg-accent-subtle px-3 py-3 text-center text-sm font-bold leading-5 text-accent-text">
          Drop into the comment
        </p>
      ) : null}
      {items.length ? (
        <ul aria-label="Files in this comment" className="m-0 flex list-none flex-wrap gap-3 p-3 pb-1">
          {items.map(({ id, up, file }) => {
            const f = (up ?? file)!;
            const failed = up?.state === "failed";
            return (
              <li key={id} className="relative">
                {isImage(f.mime) ? (
                  <span className={cn("relative block h-12 w-16 overflow-hidden rounded-lg border bg-surface-sunken", failed ? "border-2 border-dashed border-[color:var(--text-primary)]" : "border-border")}>
                    {/* eslint-disable-next-line @next/next/no-img-element -- from this device, or behind the session */}
                    <img alt={f.name} title={f.name} src={pictureSrc(id, "thumb")} className={cn("size-full object-cover", up && "opacity-50")} />
                    {up && !failed ? <Bar up={up} className="absolute inset-x-1.5 bottom-1.5" /> : null}
                  </span>
                ) : (
                  <span className={cn("flex h-12 max-w-[220px] items-center gap-2 rounded-lg border pl-2 pr-5", failed ? "border-2 border-dashed border-[color:var(--text-primary)]" : "border-border")}>
                    <Badge small name={f.name} mime={f.mime} />
                    <span className="min-w-0">
                      <span title={f.name} className="block truncate text-xs font-semibold leading-4">
                        {f.name}
                      </span>
                      {up && !failed ? <Bar up={up} className="mt-1 w-20" /> : <span className="block text-[11px] leading-4 text-secondary">{sizeText(f.bytes)}</span>}
                    </span>
                  </span>
                )}
                {failed ? (
                  <button type="button" onClick={() => retryUpload(id)} title={up.error ?? undefined} aria-label={`Couldn't upload ${f.name}. Try again`} className={cn("block text-xs font-semibold leading-6 underline underline-offset-2", RING)}>
                    Failed · Try again
                  </button>
                ) : null}
                <button type="button" aria-label={up && !failed ? `Cancel ${f.name}` : `Remove ${f.name}`} onClick={() => files.remove(id)} className={SMALL}>
                  <X aria-hidden="true" strokeWidth={2.5} className="size-3.5" />
                </button>
              </li>
            );
          })}
        </ul>
      ) : null}
      <UploadsSaid />
    </>
  );
}
