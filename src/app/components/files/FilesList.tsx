"use client";
import { useEffect, useRef } from "react";
import { Button } from "@/app/components/ui/button";
import { downloadHref, filesText } from "@/lib/files";
import { cn } from "@/lib/utils";
import { DownloadButton, RING, Thumb, useFileLine, type ViewFile } from "./parts";

/** One after the other: a browser drops downloads that start together. */
async function downloadAll(files: readonly ViewFile[]): Promise<void> {
  for (const f of files) {
    const a = document.createElement("a");
    a.href = downloadHref(f.id);
    a.download = f.name;
    a.click();
    await new Promise((r) => setTimeout(r, 400));
  }
}

/** FEAT-31: every file on a task, in the text and in its comments. */
export function FilesList({ files, onPick, hint = "Click a file to jump to it in the description or comment.", heading = true }: { files: readonly ViewFile[]; onPick: (f: ViewFile) => void; hint?: string; heading?: boolean }) {
  const line = useFileLine();
  const list = useRef<HTMLUListElement>(null);
  useEffect(() => list.current?.querySelector("button")?.focus(), []);
  return (
    // eslint-disable-next-line jsx-a11y/no-static-element-interactions -- a key pressed here is not one for the dialog under it
    <div className="flex flex-col gap-1.5" onKeyDown={(e) => e.key !== "Tab" && e.key !== "Escape" && e.stopPropagation()}>
      <div className="flex items-center justify-between gap-2 px-1">
        {heading ? <b className="text-sm font-bold leading-5">{filesText(files.length)} on this task</b> : <span />}
        {files.length > 1 ? (
          <Button variant="text" size="sm" className="text-xs !text-primary underline underline-offset-2" onClick={() => void downloadAll(files)}>
            Download all
          </Button>
        ) : null}
      </div>
      {/* Six rows, then it scrolls. */}
      <ul ref={list} className="m-0 max-h-[min(324px,50dvh)] list-none overflow-y-auto p-0">
        {files.map((f) => (
          <li key={f.id} className="flex min-h-[54px] items-center gap-1 border-b border-border last:border-b-0">
            <button type="button" onClick={() => onPick(f)} className={cn("flex min-h-[52px] min-w-0 flex-1 items-center gap-2.5 rounded-control px-1 text-left hover:bg-surface-sunken", RING, "focus-visible:-outline-offset-2")}>
              <Thumb file={f} />
              <span className="min-w-0 flex-1">
                <span title={f.name} className="block truncate text-[13px] font-semibold leading-[18px]">
                  {f.name}
                </span>
                <span className="block truncate text-xs leading-4 text-secondary">{[...line(f), f.comment_id ? "in a comment" : "in description"].join(" · ")}</span>
              </span>
            </button>
            <DownloadButton file={f} />
          </li>
        ))}
      </ul>
      <p className="px-1 text-xs leading-4 text-secondary">{hint}</p>
    </div>
  );
}
