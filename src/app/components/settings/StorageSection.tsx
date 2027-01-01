"use client";
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Badge, Thumb } from "@/app/components/files/parts";
import { taskHref } from "@/app/components/search/searchModel";
import { Button } from "@/app/components/ui/button";
import type { StoredFile } from "@/app/contracts/files";
import type { ToastController } from "@/hooks/toastController";
import { filesText, sizeText } from "@/lib/files";
import { useMyFiles, useTrashFile } from "@/lib/query/files";
import { cn } from "@/lib/utils";
import { SettingsSection } from "./SettingsSection";

const SHOWN = 10;

/** FEAT-31 Settings › Storage: my files, biggest first. Deleting one moves it to the Trash, which frees its space when it is emptied. */
export default function StorageSection({ toast }: { toast: ToastController }) {
  const { data } = useMyFiles();
  const trash = useTrashFile();
  const heading = useRef<HTMLHeadingElement>(null);
  const [all, setAll] = useState(false);
  const known = data !== undefined;
  useEffect(() => {
    if (known && window.location.hash === "#storage") heading.current?.scrollIntoView({ block: "start" });
  }, [known]);
  if (!data) return null;

  const { files, storage } = data;
  const share = Math.min(1, storage.used / storage.limit);
  const restore = (f: StoredFile) => trash.mutate({ id: f.id, back: true }, { onError: () => toast.error(`Couldn't put ${f.name} back`, "It is in the Trash.") });
  const remove = (f: StoredFile) =>
    trash.mutate(
      { id: f.id },
      {
        onSuccess: () => {
          heading.current?.focus({ preventScroll: true });
          toast.show({ title: `${f.name} moved to the Trash`, tone: "success", action: { label: "Undo", onAction: () => restore(f) } }, { displayMs: 8_000 });
        },
        onError: () => toast.error(`Couldn't delete ${f.name}`, "Please try again."),
      }
    );
  return (
    <SettingsSection id="storage" title="Storage" description="Files you added to tasks and comments. Space is free again when a file leaves the Trash." headingRef={heading}>
      <div className="flex flex-col gap-1.5">
        <p className="text-sm leading-5">
          <b className="font-bold">{sizeText(storage.used)}</b> of {sizeText(storage.limit)} used
        </p>
        <div role="meter" aria-label="Storage used" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(share * 100)} className="h-2 overflow-hidden rounded-full bg-border">
          <div style={{ width: `${share * 100}%` }} className={cn("h-full rounded-full", share >= 1 ? "bg-error" : "bg-[var(--text-primary)]")} />
        </div>
      </div>
      {files.length ? (
        <ul className="rounded-card border border-border bg-surface-raised">
          {(all ? files : files.slice(0, SHOWN)).map((f) => (
            <li key={f.id} className="flex min-h-[60px] items-center gap-3 border-t border-border py-1.5 pl-3 pr-1 first:border-t-0">
              {f.trashed ? <Badge name={f.name} mime={f.mime} /> : <Thumb file={f} />}
              <div className="min-w-0 flex-1">
                <p title={f.name} className="truncate text-sm font-semibold leading-5">
                  {f.name}
                </p>
                <p className="truncate text-xs leading-4 text-secondary">
                  {sizeText(f.bytes)}
                  {f.trashed ? (
                    " · in the Trash"
                  ) : f.task_id && f.task_title ? (
                    <>
                      {" · "}
                      <Link href={taskHref({ task_id: f.task_id, project_id: f.project_id, template_id: null })} className="underline underline-offset-2 hover:text-primary">
                        {f.task_title}
                      </Link>
                    </>
                  ) : null}
                </p>
              </div>
              {f.trashed ? null : (
                <Button variant="ghost" size="sm" aria-label={`Delete ${f.name}`} disabled={trash.isPending} onClick={() => remove(f)}>
                  Delete
                </Button>
              )}
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-sm leading-5 text-secondary">No files yet.</p>
      )}
      {files.length > SHOWN && !all ? (
        <Button variant="secondary" size="sm" className="self-start" onClick={() => setAll(true)}>
          Show all {filesText(files.length)}
        </Button>
      ) : null}
    </SettingsSection>
  );
}
