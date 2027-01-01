"use client";
import { useState } from "react";
import { ArrowRight, MessageSquare } from "lucide-react";
import type { TaskEditor } from "@/app/components/tasks/useTaskEditor";
import { Button } from "@/app/components/ui/button";
import { Dialog } from "@/app/components/ui/overlay";
import { commentCount } from "@/lib/commentLine";
import { openComments } from "@/lib/commentsPanel";

/** Leaves the task dialog for its comments. `dialog` goes where it is used. */
export function useLeaveToComments(editor: TaskEditor, described: () => Promise<boolean>) {
  const [asking, setAsking] = useState<{ commentId?: string } | null>(null);
  const { task, open, close, saveThen, dirty } = editor;
  const show = (commentId?: string) =>
    // Once the dialog has closed and given the focus back.
    void (task && window.setTimeout(() => openComments({ taskId: task.task_id, title: task.title, commentId, openTask: () => open({ mode: "update", task }) }), 0));
  const leave = (commentId?: string) => {
    close();
    show(commentId);
  };
  const go = async (commentId?: string) => {
    if (!(await described())) return;
    if (dirty) setAsking({ commentId });
    else leave(commentId);
  };
  const dialog = (
    <Dialog
      open={asking !== null}
      onOpenChange={(o) => !o && setAsking(null)}
      title="Save your changes first?"
      description="This task has changes that aren't saved yet."
      footer={
        <>
          <Button
            variant="ghost"
            onClick={() => {
              setAsking(null);
              leave(asking?.commentId);
            }}
          >
            Open without saving
          </Button>
          <Button variant="secondary" onClick={() => setAsking(null)}>
            Keep editing
          </Button>
          <Button
            onClick={() => {
              setAsking(null);
              void saveThen(() => show(asking?.commentId));
            }}
          >
            Save task
          </Button>
        </>
      }
    />
  );
  return { go, dialog };
}

/** FEAT-29, at the foot of the task dialog: "Comments and activity · 4 · 2 new →". Changes not saved are asked about first; the description saves itself (`described`, FEAT-30). */
export function EditorComments({ editor, described }: { editor: TaskEditor; described: () => Promise<boolean> }) {
  const { task, isLoading } = editor;
  const { go, dialog } = useLeaveToComments(editor, described);
  if (!task) return null;
  return (
    <>
      <button
        type="button"
        disabled={isLoading}
        onClick={() => void go()}
        className="flex min-h-11 w-full items-center gap-2 rounded-control text-left text-sm font-bold leading-5 text-secondary hover:text-primary focus-visible:[outline-style:solid] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus-ring disabled:opacity-45"
      >
        <MessageSquare aria-hidden="true" strokeWidth={2} className={task.comments?.unread ? "size-4 shrink-0 fill-current" : "size-4 shrink-0"} />
        <span>
          Comments and activity
          {task.comments?.count ? ` · ${commentCount(task.comments)}` : null}
        </span>
        <ArrowRight aria-hidden="true" strokeWidth={2} className="size-4 shrink-0" />
      </button>
      {dialog}
    </>
  );
}
