"use client";
import { useMemo, useSyncExternalStore, type ReactNode } from "react";
import { CircleAlert, Download, Paperclip, X } from "lucide-react";
import { Button } from "@/app/components/ui/button";
import type { CommentFile, TaskFile } from "@/app/contracts/files";
import { useNow } from "@/hooks/useNow";
import { cancelUpload, retryUpload, uploads, type Upload } from "@/lib/fileUploads";
import { badge, downloadHref, fileHref, fileSays, isImage, sizeText } from "@/lib/files";
import { useSessionUserId } from "@/lib/query/queries";
import { dayOffset, localParts, shortDate } from "@/lib/whenLabel";
import { cn } from "@/lib/utils";

export const RING = "focus-visible:[outline-style:solid] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus-ring";

/** A file as it is drawn: one in a comment doesn't say who added it (the comment does). */
export type ViewFile = CommentFile & Partial<Pick<TaskFile, "user_id" | "username" | "created_at" | "can_remove" | "comment_id">>;

export function useUploads(): readonly Upload[] {
  return useSyncExternalStore(uploads.subscribe, uploads.all, uploads.none);
}
export function useUpload(id: string): Upload | undefined {
  const all = useUploads();
  return useMemo(() => all.find((u) => u.id === id), [all, id]);
}

const DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
/** "Today", "Tue" this last week, "Thu 24 Dec" before. */
export function dayWord(at: string | Date, now: Date): string {
  const off = dayOffset(at, now);
  return off === 0 ? "Today" : off === -1 ? "Yesterday" : off > -7 && off < 0 ? DAYS[localParts(new Date(at)).weekday] : shortDate(at, now);
}
/** "PDF · 1.2 MB · Ana · Mon" */
export function useFileLine(): (f: ViewFile) => string[] {
  const now = useNow();
  const me = useSessionUserId();
  return (f) => [badge(f.name, f.mime), sizeText(f.bytes), ...(f.username ? [f.user_id === me ? "You" : f.username] : []), ...(f.created_at ? [dayWord(f.created_at, now)] : [])];
}

export function Badge({ name, mime, small }: { name: string; mime: string; small?: boolean }) {
  return (
    <span
      aria-hidden="true"
      className={cn(
        "grid shrink-0 place-items-center rounded-lg border border-border bg-surface-sunken font-body font-extrabold tracking-[.02em] text-primary",
        small ? "size-8 text-[8px]" : "size-10 text-[10px]"
      )}
    >
      {badge(name, mime)}
    </span>
  );
}

export function Bar({ up, className }: { up: Upload; className?: string }) {
  const now = Math.round(up.progress * 100);
  return (
    <span role="progressbar" aria-label={`${up.name} uploading`} aria-valuemin={0} aria-valuemax={100} aria-valuenow={now} className={cn("block h-1.5 overflow-hidden rounded-full bg-border", className)}>
      <span style={{ width: `${now}%` }} className="block h-full rounded-full bg-[var(--text-primary)] transition-[width] duration-fast motion-reduce:transition-none" />
    </span>
  );
}

const ROW = "flex items-center gap-2.5 rounded-[10px] border bg-surface-raised";

function Words({ name, line }: { name: string; line: string }) {
  return (
    <span className="min-w-0 flex-1">
      <span title={name} className="block truncate text-[13px] font-semibold leading-[18px] text-primary">
        {name}
      </span>
      <span className="block truncate text-xs leading-4 text-secondary">{line}</span>
    </span>
  );
}

/** A file on one line. Opens in a new tab when the browser can show it, else it downloads. */
export function FileCard({ file, menu, still, hideWho }: { file: ViewFile; menu?: ReactNode; /** In the editor: a click selects it. */ still?: boolean; hideWho?: boolean }) {
  const parts = useFileLine()(file);
  const line = (hideWho ? parts.slice(0, 2) : parts).join(" · ");
  const pdf = file.mime === "application/pdf" || isImage(file.mime);
  const inside = (
    <>
      <Badge name={file.name} mime={file.mime} />
      <Words name={file.name} line={line} />
    </>
  );
  const box = "flex min-h-11 min-w-0 flex-1 items-center gap-2.5 rounded-lg text-left no-underline";
  return (
    <div className={cn(ROW, "min-h-[52px] border-border px-2 py-1")}>
      {still ? (
        <span role="img" aria-label={fileSays(file, file.username)} className={box}>
          {inside}
        </span>
      ) : (
        <a
          {...(pdf ? { href: fileHref(file.id), target: "_blank", rel: "noopener" } : { href: downloadHref(file.id), download: file.name })}
          aria-label={`${pdf ? "Open" : "Download"} ${fileSays(file, file.username)}`}
          className={cn(box, RING)}
        >
          {inside}
        </a>
      )}
      {menu}
      {still ? null : <DownloadButton file={file} />}
    </div>
  );
}

export function DownloadButton({ file, className }: { file: Pick<ViewFile, "id" | "name">; className?: string }) {
  return (
    <a href={downloadHref(file.id)} download={file.name} aria-label={`Download ${file.name}`} title="Download" className={cn("grid size-11 shrink-0 place-items-center rounded-control text-primary hover:bg-surface-sunken", RING, className)}>
      <Download aria-hidden="true" strokeWidth={2} className="size-[18px]" />
    </a>
  );
}

/** A file on its way, or one that didn't get there. */
export function UploadRow({ up, onRemove }: { up: Upload; onRemove: () => void }) {
  const failed = up.state === "failed";
  return (
    <div className={cn(ROW, "min-h-12 flex-wrap px-2 py-0.5", failed ? "border-2 border-dashed border-[color:var(--text-primary)]" : "border-border")}>
      <Badge small name={up.name} mime={up.mime} />
      <Words name={up.name} line={sizeText(up.bytes)} />
      {failed ? (
        <span className="flex flex-wrap items-center gap-x-2 gap-y-1 py-1">
          <span className="flex items-center gap-1 text-xs font-semibold leading-4 text-primary">
            <CircleAlert aria-hidden="true" strokeWidth={2} className="size-3.5 shrink-0" />
            Failed · {up.error}
          </span>
          <Button size="sm" onClick={() => retryUpload(up.id)}>
            Try again
          </Button>
          <Button size="sm" variant="secondary" onClick={onRemove}>
            Remove
          </Button>
        </span>
      ) : (
        <>
          <Bar up={up} className="w-[90px] max-sm:w-14" />
          <span aria-hidden="true" className="w-9 text-xs tabular-nums leading-4 text-secondary">{`${Math.round(up.progress * 100)}%`}</span>
          <button type="button" aria-label={`Cancel ${up.name}`} title="Cancel" onClick={onRemove} className={cn("grid size-11 shrink-0 place-items-center rounded-control hover:bg-surface-sunken", RING)}>
            <X aria-hidden="true" strokeWidth={2} className="size-4" />
          </button>
        </>
      )}
    </div>
  );
}

/** The same over a picture of it. */
export function UploadOverImage({ up, onRemove, compact }: { up: Upload; onRemove: () => void; compact?: boolean }) {
  if (up.state === "failed")
    return (
      <div className={cn("absolute inset-0 flex flex-col items-center justify-center gap-2 p-2 text-center text-[13px] font-semibold leading-[18px] text-primary [background:color-mix(in_srgb,var(--surface-raised)_82%,transparent)]", compact && "!text-xs")}>
        <span className="inline-flex items-center gap-1.5">
          <CircleAlert aria-hidden="true" strokeWidth={2} className="size-4 shrink-0" />
          Couldn&apos;t upload · {up.error}
        </span>
        <span className="flex flex-wrap justify-center gap-1.5">
          <Button size="sm" onClick={() => retryUpload(up.id)}>
            Try again
          </Button>
          <Button size="sm" variant="secondary" onClick={onRemove}>
            Remove
          </Button>
        </span>
      </div>
    );
  return (
    <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 p-2 [background:color-mix(in_srgb,var(--surface-raised)_66%,transparent)]">
      <Bar up={up} className="w-3/5" />
      <span className="text-xs font-semibold leading-4 text-primary">
        {up.state === "waiting" ? "Waiting" : `Uploading ${Math.round(up.progress * 100)}%`} ·{" "}
        <button type="button" aria-label={`Cancel ${up.name}`} onClick={onRemove} className={cn("relative underline underline-offset-2 before:absolute before:-inset-x-3 before:-inset-y-3.5 before:content-['']", RING)}>
          Cancel
        </button>
      </span>
    </div>
  );
}

/** Where the picture comes from: this device while it is at hand, then the website, no wider than it is drawn. */
export const pictureSrc = (id: string, size: "thumb" | "text" | "full") => uploads.preview(id) ?? fileHref(id, size);

/** A small picture, or the type square. */
export function Thumb({ file }: { file: Pick<ViewFile, "id" | "name" | "mime"> }) {
  if (!isImage(file.mime)) return <Badge name={file.name} mime={file.mime} />;
  // eslint-disable-next-line @next/next/no-img-element -- behind the session; the website makes its sizes
  return <img alt="" src={fileHref(file.id, "thumb")} width={44} height={36} loading="lazy" className="h-9 w-11 shrink-0 rounded-lg border border-border bg-surface-sunken object-cover" />;
}

export const Clip = ({ className }: { className?: string }) => <Paperclip aria-hidden="true" strokeWidth={2} className={cn("size-3.5 shrink-0", className)} />;

export const dropUpload = cancelUpload;

/** What a screen reader hears of the uploads. One in the dialog, one on the page: only the one in reach is read. */
export function UploadsSaid() {
  const words = useSyncExternalStore(uploads.subscribe, uploads.said, () => "");
  return (
    <p role="status" className="sr-only">
      {words}
    </p>
  );
}
