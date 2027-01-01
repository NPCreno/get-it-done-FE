"use client";
import { useCallback, useEffect, useId, useMemo, useRef, useState, type ReactNode, type RefObject } from "react";
import dynamic from "next/dynamic";
import { useQueryClient } from "@tanstack/react-query";
import { FilesContext, type FilesInEditor, type FilesSlot } from "@/app/components/richText/filesSlot";
import type { DescriptionHandle } from "@/app/components/richText/useDescription";
import { Popover, PopoverContent, PopoverTrigger } from "@/app/components/shadcn/popover";
import { Button } from "@/app/components/ui/button";
import { Input, fieldLabelClasses } from "@/app/components/ui/field";
import { Dialog } from "@/app/components/ui/overlay";
import { FILE_LIMITS, type TaskFile } from "@/app/contracts/files";
import type { ToastController } from "@/hooks/toastController";
import { addUploads, cancelUpload, uploads } from "@/lib/fileUploads";
import { downloadHref, fileHref, fileIdsIn, filesText, isImage, readFileLine, sortFiles, withFileLines, writeFileLine, type Rejected } from "@/lib/files";
import { hasFiles, takeJump } from "@/lib/filesPanel";
import { putFile, refreshFiles, useFileActions, useTaskFiles } from "@/lib/query/files";
import { useSessionUserId } from "@/lib/query/queries";
import { FileBlock, TaskFilesContext, type TaskFilesHere } from "./FileBlock";
import { FilesList } from "./FilesList";
import { RejectedFiles, StorageNote, UploadsLine } from "./Messages";
import { Clip, UploadsSaid, useUploads } from "./parts";

const LargeView = dynamic(() => import("./LargeView"), { ssr: false });
const UNDO_MS = 8_000;
const NO_FILES: readonly TaskFile[] = [];
const blockOf = (id: string) => document.querySelector<HTMLElement>(`[role="dialog"] [data-file-block="${CSS.escape(id)}"]`);

/** FEAT-31: the files of the task that is open, for its description. */
export function TaskFiles({
  task,
  toast,
  field,
  onComment,
  children,
}: {
  task: { task_id: string; title: string; project_id?: string | null; template_id?: string | null };
  toast: ToastController | null;
  field: RefObject<DescriptionHandle | null>;
  /** Shows a comment of this task. */
  onComment: (commentId: string) => void;
  children: ReactNode;
}) {
  const taskId = task.task_id;
  const userId = useSessionUserId() ?? "";
  const qc = useQueryClient();
  const { data } = useTaskFiles(taskId);
  const actions = useFileActions(taskId);
  const all = useUploads();
  const mine = useMemo(() => all.filter((u) => u.taskId === taskId && !u.inComment), [all, taskId]);
  const everything = data?.files ?? NO_FILES;
  const inTask = useMemo(() => data?.files.filter((f) => !f.comment_id), [data]);
  const [rejected, setRejected] = useState<Rejected[]>([]);
  const [viewing, setViewing] = useState<{ id: string; images: TaskFile[] } | null>(null);
  const [describing, setDescribing] = useState<{ id: string; alt: string } | null>(null);
  const [listing, setListing] = useState(false);
  const [dragging, setDragging] = useState<number | null>(null);
  const [editing, setEditing] = useState(false);
  const editor = useRef<FilesInEditor | null>(null);
  /** Every file this task had while it was open: Undo in the editor may bring its line back. */
  const seen = useRef(new Set<string>());
  /** The toast with "Move". */
  const moving = useRef(0);
  useEffect(() => uploads.show(taskId), [taskId]);

  const live = useRef({ data, mine, inTask });
  useEffect(() => {
    live.current = { data, mine, inTask };
    for (const f of [...(inTask ?? NO_FILES), ...mine]) seen.current.add(f.id);
  });

  // ---------------------------------------------------------------- adding

  const add = useCallback(
    (picked: readonly File[]) => {
      const { data: d, mine: going } = live.current;
      const has = (d?.files.length ?? 0) + going.length;
      const { ok, no } = sortFiles(picked, FILE_LIMITS.perTask - has);
      let room = d ? d.storage.limit - d.storage.used - going.reduce((n, u) => n + u.bytes, 0) : Infinity;
      const fit = ok.filter((f) => {
        if (f.size > room) {
          no.push({ name: f.name, why: ": there is not enough storage left. Free some space in Settings › Storage." });
          return false;
        }
        room -= f.size;
        return true;
      });
      setRejected(no);
      const added = addUploads(userId, fit, { taskId, task, inComment: false }, (file) => {
        putFile(qc, userId, taskId, file);
        refreshFiles(qc, userId);
      });
      added.forEach((u) => seen.current.add(u.id));
      return added.map((u) => ({ id: u.id, name: u.name }));
    },
    // The task's title only names it at the foot of the page.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [qc, taskId, userId]
  );

  /** From anywhere in the dialog: at the caret while it is being written, else at the end. */
  const addHere = useCallback(
    (picked: readonly File[]) => {
      const added = add(picked);
      if (!added.length) return;
      if (editor.current) return editor.current.insert(added);
      toast?.show(
        {
          title: `${filesText(added.length)} added`,
          tone: "success",
          action: {
            label: "Move",
            onAction: () => {
              field.current?.edit();
              // Once the editor is there.
              const pick = (left: number) => window.setTimeout(() => (editor.current ? editor.current.pick(added[0].id) : left && pick(left - 1)), 60);
              pick(30);
            },
          },
        },
        { displayMs: UNDO_MS }
      );
      moving.current = toast?.getSnapshot().id ?? 0;
    },
    [add, field, toast]
  );
  // "Move" is for the task while it is open.
  useEffect(() => () => void (moving.current && toast?.getSnapshot().id === moving.current && toast.close()), [toast]);

  // A file held over the dialog, or pasted into it. The editor and the comments take their own.
  useEffect(() => {
    let timer = 0;
    const over = (e: DragEvent) => {
      if (!hasFiles(e.dataTransfer)) return;
      if (!e.defaultPrevented) {
        e.preventDefault();
        e.dataTransfer!.dropEffect = "copy";
      }
      setDragging([...e.dataTransfer!.items].filter((i) => i.kind === "file").length || 1);
      window.clearTimeout(timer);
      // There is no sure sign of a drag that left the window.
      timer = window.setTimeout(() => setDragging(null), 250);
    };
    const drop = (e: DragEvent) => {
      if (!hasFiles(e.dataTransfer)) return;
      window.clearTimeout(timer);
      setDragging(null);
      if (e.defaultPrevented) return;
      e.preventDefault();
      addHere([...e.dataTransfer!.files]);
    };
    const paste = (e: ClipboardEvent) => {
      if (e.defaultPrevented || !e.clipboardData?.files.length || e.clipboardData.getData("text/plain")) return;
      e.preventDefault();
      addHere([...e.clipboardData.files]);
    };
    document.addEventListener("dragover", over);
    document.addEventListener("drop", drop);
    document.addEventListener("paste", paste);
    return () => {
      window.clearTimeout(timer);
      document.removeEventListener("dragover", over);
      document.removeEventListener("drop", drop);
      document.removeEventListener("paste", paste);
    };
  }, [addHere]);

  // -------------------------------------------------------- what can be done

  const putBack = useCallback(
    async (id: string, inText?: () => void) => {
      try {
        await actions.restore(id);
        inText?.();
      } catch {
        toast?.error("Couldn't put the file back", "It is in the Trash for 30 days.");
      }
    },
    [actions, toast]
  );
  const remove = useCallback(
    (id: string) => {
      const open = editor.current;
      const inText = open?.takeOut(id);
      if (uploads.all().some((u) => u.id === id)) return cancelUpload(id);
      const was = live.current.inTask?.find((f) => f.id === id) ?? uploads.arrived(id);
      if (!was) return;
      const back = () => editor.current === open && inText?.();
      uploads.forget(id);
      actions.remove(id).then(
        () =>
          toast?.show({ title: `${was.name} removed`, tone: "success", action: { label: "Undo", onAction: () => void putBack(id, back) } }, { displayMs: UNDO_MS }),
        () => {
          back();
          toast?.error(`Couldn't remove ${was.name}`, "Please try again.");
        }
      );
    },
    [actions, putBack, toast]
  );

  const open = useCallback((id: string) => {
    const files = live.current.inTask ?? NO_FILES;
    const file = files.find((f) => f.id === id) ?? uploads.arrived(id);
    if (!file) return;
    if (!isImage(file.mime)) {
      if (file.mime === "application/pdf") return void window.open(fileHref(id), "_blank", "noopener");
      const a = document.createElement("a");
      a.href = downloadHref(id);
      a.download = file.name;
      return a.click();
    }
    // In the order they are on the screen.
    const ids = [...document.querySelectorAll<HTMLElement>('[role="dialog"] [data-file-block]')].map((el) => el.dataset.fileBlock);
    const images = files.filter((f) => isImage(f.mime) && ids.includes(f.id)).sort((a, b) => ids.indexOf(a.id) - ids.indexOf(b.id));
    setViewing({ id, images: images.some((f) => f.id === id) ? images : [file] });
  }, []);
  const closeView = () => {
    const id = viewing?.id;
    setViewing(null);
    window.setTimeout(() => {
      if (!id) return;
      if (editor.current) editor.current.pick(id);
      else blockOf(id)?.querySelector<HTMLElement>("[data-file-open]")?.focus();
    }, 0);
  };

  const jump = useCallback((id: string) => {
    const el = blockOf(id);
    if (editor.current) editor.current.pick(id);
    // The focus opens the fold it may be under.
    else el?.querySelector<HTMLElement>("[data-file-open], a[href]")?.focus({ preventScroll: true });
    window.setTimeout(() => blockOf(id)?.scrollIntoView({ block: "center" }), 50);
  }, []);
  const loaded = data !== undefined;
  useEffect(() => {
    if (!loaded) return;
    const id = takeJump(taskId);
    // After the dialog has put the focus on its title.
    if (id) window.setTimeout(() => jump(id), 150);
  }, [loaded, taskId, jump]);

  const here = useMemo<TaskFilesHere>(
    () => ({
      files: inTask,
      open,
      remove,
      putBack: (id) => void putBack(id),
      copyLink: (id) =>
        void navigator.clipboard.writeText(window.location.origin + fileHref(id)).then(
          () => toast?.success("Link copied"),
          () => toast?.error("Couldn't copy the link")
        ),
      describe: (id, alt) => setDescribing({ id, alt }),
    }),
    [inTask, open, remove, putBack, toast]
  );

  const describe = async (id: string, words: string) => {
    setDescribing(null);
    const name = inTask?.find((f) => f.id === id)?.name ?? "";
    const alt = words.trim() || name;
    const ok = await field.current?.rewrite((text) => {
      let there = false;
      const lines = text.split("\n").map((l) => {
        const f = readFileLine(l);
        if (f?.id !== id) return l;
        there = true;
        return writeFileLine({ ...f, alt });
      });
      return there ? lines.join("\n") : withFileLines(text, [{ id, name: alt }]);
    });
    if (ok) toast?.success("Description of the image saved");
    else toast?.error("Couldn't save it", "Please try again.");
  };

  // ------------------------------------------------------------------ drawing

  const pending = mine.filter((u) => !inTask?.some((f) => f.id === u.id));
  const after = (text: string) => {
    const named = new Set(fileIdsIn(text));
    const rest = [...(inTask ?? NO_FILES), ...pending].filter((f) => !named.has(f.id));
    return rest.length ? (
      <div>
        {rest.map((f) => (
          <FileBlock key={f.id} id={f.id} alt={f.name} small={false} />
        ))}
      </div>
    ) : null;
  };
  const slot: FilesSlot = {
    title: task.title,
    Block: FileBlock,
    header: everything.length ? (
      <Popover open={listing} onOpenChange={setListing}>
        <PopoverTrigger asChild>
          <Button variant="text" size="sm" className="min-h-7 shrink-0 gap-1 !px-1 text-[13px]" aria-label={`${filesText(everything.length)} on this task`}>
            <Clip className="!size-3.5" />
            {filesText(everything.length)}
          </Button>
        </PopoverTrigger>
        <PopoverContent
          align="end"
          data-rich-pop=""
          aria-label="Files on this task"
          // The dialog under it holds the page's wheel.
          onWheel={(e) => e.stopPropagation()}
          onTouchMove={(e) => e.stopPropagation()}
          className="w-[460px] max-w-[calc(100vw-16px)] rounded-card border-border bg-surface-raised p-2 font-body text-primary shadow-raised"
        >
          <FilesList
            files={everything}
            onPick={(f) => {
              setListing(false);
              if (f.comment_id) onComment(f.comment_id);
              // After the focus is back on the link.
              else window.setTimeout(() => jump(f.id), 0);
            }}
          />
        </PopoverContent>
      </Popover>
    ) : null,
    top: (
      <>
        <RejectedFiles items={rejected} onClose={() => setRejected([])} />
        <StorageNote storage={data?.storage} userId={userId} />
      </>
    ),
    after,
    foot: (
      <>
        {dragging !== null ? <DropZone editing={editing} /> : null}
        <UploadsLine items={mine} taskId={taskId} onCancel={remove} />
        <UploadsSaid />
      </>
    ),
    attach: (text) => {
      const { inTask: files, mine: going } = live.current;
      if (!files) return text;
      const have = [...files, ...going.filter((u) => !files.some((f) => f.id === u.id))];
      const ids = new Set(have.map((f) => f.id));
      const kept = text
        .split("\n")
        .filter((l) => {
          const f = readFileLine(l);
          return !f || ids.has(f.id);
        })
        .join("\n");
      const named = new Set(fileIdsIn(kept));
      return withFileLines(
        kept,
        have.filter((f) => !named.has(f.id))
      );
    },
    knows: (id) => !live.current.data || seen.current.has(id),
    add,
    open,
    remove,
    onEditing: setEditing,
    editor,
    field,
  };

  return (
    <TaskFilesContext.Provider value={here}>
      <FilesContext.Provider value={slot}>{children}</FilesContext.Provider>
      {viewing ? <LargeView images={viewing.images} id={viewing.id} onMove={(id) => setViewing((v) => v && { ...v, id })} onClose={closeView} /> : null}
      {describing ? <Describe alt={describing.alt} onSave={(w) => void describe(describing.id, w)} onClose={() => setDescribing(null)} /> : null}
    </TaskFilesContext.Provider>
  );
}

function DropZone({ editing }: { editing: boolean }) {
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    // Braces: in newer browsers it answers with a promise, which is no cleanup.
    void box.current?.scrollIntoView({ block: "nearest" });
  }, []);
  return (
    <div
      ref={box}
      aria-hidden="true"
      className={`flex flex-col items-center justify-center gap-1 rounded-[10px] border-2 border-dashed border-[color:var(--text-primary)] bg-accent-subtle px-3 text-center text-accent-text ${editing ? "min-h-14" : "min-h-[120px]"}`}
    >
      {editing ? null : <Clip className="size-5" />}
      <b className="text-sm font-bold leading-5">{editing ? "Drop into the description" : "Drop to add at the end of the description"}</b>
      {editing ? null : <span className="text-xs leading-4">Images, PDF, Office, text, CSV · up to 25 MB each</span>}
    </div>
  );
}

/** What is on a picture, for those who can't see it. */
function Describe({ alt, onSave, onClose }: { alt: string; onSave: (words: string) => void; onClose: () => void }) {
  const [words, setWords] = useState(alt);
  const id = useId();
  const input = useRef<HTMLInputElement>(null);
  return (
    <Dialog
      open
      onOpenChange={(o) => !o && onClose()}
      title="Describe image"
      description="Read aloud to people who can't see it. Without one, they hear the file's name."
      initialFocusRef={input}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button onClick={() => onSave(words)}>Save</Button>
        </>
      }
    >
      <div className="flex flex-col gap-1.5">
        <label htmlFor={id} className={fieldLabelClasses}>
          What is on it
        </label>
        <Input
          ref={input}
          id={id}
          value={words}
          maxLength={250}
          onChange={(e) => setWords(e.target.value)}
          onKeyDown={(e) => {
            e.stopPropagation();
            if (e.key === "Enter") onSave(words);
          }}
        />
      </div>
    </Dialog>
  );
}
