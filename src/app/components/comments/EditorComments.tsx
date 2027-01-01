"use client";
import { useState } from "react";
import { ArrowRight, MessageSquare } from "lucide-react";
import type { TaskEditor } from "@/app/components/tasks/useTaskEditor";
import { Button } from "@/app/components/ui/button";
import { Dialog } from "@/app/components/ui/overlay";
import { commentCount } from "@/lib/commentLine";
import { openComments } from "@/lib/commentsPanel";

/** FEAT-29, at the foot of the task dialog: "Comments and activity · 4 · 2 new →". Changes not saved are asked about first; the description saves itself (`described`, FEAT-30). */
export function EditorComments({ editor, described }: { editor: TaskEditor; described: () => Promise<boolean> }) {
  const [asking, setAsking] = useState(false);
  const { task, open, close, saveThen, dirty, isLoading } = editor;
  if (!task) return null;
  const show = () =>
    // Once the dialog has closed and given the focus back.
    window.setTimeout(() => openComments({ taskId: task.task_id, title: task.title, openTask: () => open({ mode: "update", task }) }), 0);
  const leave = () => {
    close();
    show();
  };
  const press = async () => {
    if (!(await described())) return;
    if (dirty) setAsking(true);
    else leave();
  };
  return (
    <>
      <button
        type="button"
        disabled={isLoading}
        onClick={() => void press()}
        className="flex min-h-11 w-full items-center gap-2 rounded-control text-left text-sm font-bold leading-5 text-secondary hover:text-primary focus-visible:[outline-style:solid] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus-ring disabled:opacity-45"
      >
        <MessageSquare aria-hidden="true" strokeWidth={2} className={task.comments?.unread ? "size-4 shrink-0 fill-current" : "size-4 shrink-0"} />
        <span>
          Comments and activity
          {task.comments?.count ? ` · ${commentCount(task.comments)}` : null}
        </span>
        <ArrowRight aria-hidden="true" strokeWidth={2} className="size-4 shrink-0" />
      </button>
      <Dialog
        open={asking}
        onOpenChange={setAsking}
        title="Save your changes first?"
        description="This task has changes that aren't saved yet."
        footer={
          <>
            <Button
              variant="ghost"
              onClick={() => {
                setAsking(false);
                leave();
              }}
            >
              Open without saving
            </Button>
            <Button variant="secondary" onClick={() => setAsking(false)}>
              Keep editing
            </Button>
            <Button
              onClick={() => {
                setAsking(false);
                void saveThen(show);
              }}
            >
              Save task
            </Button>
          </>
        }
      />
    </>
  );
}
