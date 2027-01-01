"use client";
import { useState } from "react";
import { Button } from "@/app/components/ui/button";
import { Dialog } from "@/app/components/ui/overlay";
import { cancelUpload, uploads } from "@/lib/fileUploads";

/** FEAT-31: a task that is closed while its files upload: they go on, and that is said first. */
export function useUploadsFirst(taskId: string | undefined, leave: () => void) {
  const [count, setCount] = useState(0);
  const close = () => {
    const busy = taskId ? uploads.busy(taskId).filter((u) => !u.inComment).length : 0;
    if (busy) setCount(busy);
    else leave();
  };
  const dialog = (
    <Dialog
      open={count > 0}
      onOpenChange={(o) => !o && setCount(0)}
      title={count === 1 ? "1 file is still uploading" : `${count} files are still uploading`}
      description={count === 1 ? "It will finish in the background and appear in the description." : "They'll finish in the background and appear in the description."}
      footer={
        <>
          <Button
            variant="secondary"
            onClick={() => {
              uploads.busy(taskId).forEach((u) => u.inComment || cancelUpload(u.id));
              setCount(0);
              leave();
            }}
          >
            Cancel uploads
          </Button>
          <Button
            onClick={() => {
              setCount(0);
              leave();
            }}
          >
            Close
          </Button>
        </>
      }
    />
  );
  return { close, dialog };
}
