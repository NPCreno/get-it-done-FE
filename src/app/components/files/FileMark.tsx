import { Paperclip } from "lucide-react";
import type { FileSummary } from "@/app/contracts/fileRows";
import { fileHref, summarySays } from "@/lib/fileLine";
import { cn } from "@/lib/utils";

/** FEAT-31, on rows, cards and in the table: the first picture and "+2", or a paperclip and how many. Nothing without files. */
export function FileMark({ files, className }: { files: FileSummary | null | undefined; className?: string }) {
  if (!files?.count) return null;
  const says = summarySays(files);
  return (
    <span role="img" aria-label={says} title={says} className={cn("inline-flex shrink-0 items-center gap-1 align-middle text-xs font-semibold leading-4 text-secondary", className)}>
      {files.first ? (
        <>
          {/* eslint-disable-next-line @next/next/no-img-element -- behind the session; the website makes its sizes */}
          <img alt="" src={fileHref(files.first, "thumb")} width={36} height={28} loading="lazy" draggable={false} className="h-7 w-9 rounded-md border border-border bg-surface-sunken object-cover" />
          {files.count > 1 ? <span aria-hidden="true">{`+${files.count - 1}`}</span> : null}
        </>
      ) : (
        <>
          <Paperclip aria-hidden="true" strokeWidth={2} className="size-3.5" />
          <span aria-hidden="true" className="tabular-nums">
            {files.count}
          </span>
        </>
      )}
    </span>
  );
}
