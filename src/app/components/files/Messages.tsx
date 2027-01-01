"use client";
import { useState } from "react";
import { CircleAlert, X } from "lucide-react";
import { Button } from "@/app/components/ui/button";
import type { StorageUse } from "@/app/contracts/files";
import { cancelUpload, timeLeft, uploads, type Upload } from "@/lib/fileUploads";
import { filesText, type Rejected } from "@/lib/files";
import { RING } from "./parts";
import { cn } from "@/lib/utils";

const GB = 1024 ** 3;
const gb = (n: number) => String(Math.round((n / GB) * 10) / 10);
/** From here on it is said, once. */
export const ALMOST = 0.9;
export const STORAGE_HREF = "/profileSettings#storage";

/** What wasn't added, and why. */
export function RejectedFiles({ items, onClose }: { items: readonly Rejected[]; onClose: () => void }) {
  if (!items.length) return null;
  return (
    <div role="alert" className="flex items-start gap-2 rounded-[10px] border-2 border-[color:var(--text-primary)] bg-surface-raised py-2 pl-3 pr-1 text-[13px] leading-5 text-primary">
      <CircleAlert aria-hidden="true" strokeWidth={2} className="mt-0.5 size-4 shrink-0" />
      <div className="min-w-0 flex-1">
        <b className="font-bold">{filesText(items.length)} {items.length === 1 ? "wasn't" : "weren't"} added</b>
        <ul className="m-0 list-disc pl-4 [overflow-wrap:anywhere]">
          {items.map((r, i) => (
            <li key={i}>
              {r.name}
              {r.why}
            </li>
          ))}
        </ul>
      </div>
      <button type="button" aria-label="Dismiss" onClick={onClose} className={cn("-my-1 grid size-11 shrink-0 place-items-center rounded-control hover:bg-surface-sunken", RING)}>
        <X aria-hidden="true" strokeWidth={2} className="size-4" />
      </button>
    </div>
  );
}

const almostKey = (userId: string) => `gid:files:almost:${userId}`;
const wasTold = (userId: string) => {
  try {
    return localStorage.getItem(almostKey(userId)) !== null;
  } catch {
    return false;
  }
};

/** Almost full is said once, and full as long as it is. A new tab: what is written in the dialog stays. */
export function StorageNote({ storage, userId }: { storage: StorageUse | undefined; userId: string }) {
  const [told, setTold] = useState(() => wasTold(userId));
  if (!storage?.limit || storage.used < storage.limit * ALMOST) return null;
  const full = storage.used >= storage.limit;
  if (!full && told) return null;
  const close = () => {
    setTold(true);
    try {
      localStorage.setItem(almostKey(userId), "1");
    } catch {
      /* said again next time */
    }
  };
  return (
    <div role="status" className={cn("flex flex-wrap items-center gap-x-3 rounded-[10px] px-3 py-2 text-[13px] leading-5", full ? "border-2 border-[color:var(--text-primary)]" : "bg-accent-subtle text-accent-text")}>
      <span className="min-w-0 flex-1 basis-56">
        {full
          ? "Storage is full. New files can't be added until some space is free. Your tasks and text are fine."
          : `${gb(storage.used)} of ${gb(storage.limit)} GB used. You can free space in Settings › Storage.`}
      </span>
      <Button asChild variant="secondary" size="sm">
        <a href={STORAGE_HREF} target="_blank" rel="noopener" onClick={full ? undefined : close}>
          {full ? "Free up space" : "See largest files"}
        </a>
      </Button>
      {full ? null : (
        <Button variant="text" size="sm" onClick={close}>
          OK
        </Button>
      )}
    </div>
  );
}

/** "3 of 4 uploading · about 10 s" */
export function UploadsLine({ items, taskId, onCancel }: { items: readonly Upload[]; taskId: string; onCancel?: (id: string) => void }) {
  const busy = items.filter((u) => u.state !== "failed");
  // eslint-disable-next-line react-hooks/purity -- drawn again with each step of an upload
  const left = timeLeft(busy, Date.now());
  const total = busy.length + uploads.landed(taskId);
  if (total < 2 || !busy.length) return null;
  return (
    <p className="flex min-h-9 flex-wrap items-center gap-x-2 text-[13px] leading-5 text-secondary">
      <span className="tabular-nums">
        {busy.length} of {total} uploading{left ? ` · ${left}` : ""}
      </span>
      <Button variant="text" size="sm" className="text-[13px]" onClick={() => busy.forEach((u) => (onCancel ?? cancelUpload)(u.id))}>
        Cancel all
      </Button>
    </p>
  );
}
