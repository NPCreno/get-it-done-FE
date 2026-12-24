"use client";
import { useEffect, useRef, useState } from "react";
import { Check, Plus, X } from "lucide-react";
import type { ISubTask } from "@/app/interface/ISubTask";
import { Button } from "@/app/components/ui/button";
import { isUserFacing } from "@/lib/apiClient";
import { useCreateSubTask, useDeleteSubTask, useRenameSubTask, useSetSubTaskStatus } from "@/lib/query/mutations";
import { failureOf } from "@/lib/query/unwrap";
import { cn } from "@/lib/utils";
import { SUBTASK_COPY, SUBTASK_TITLE_MAX, renameToSend, subtaskTitleError } from "./subtaskModel";

/** UX-06: a touch screen has no hover, so the hover-only Delete always shows there. */
const TOUCH_SHOWS = "[@media(hover:none)]:opacity-100";

/**
 * SUB-01: the subtasks under a Today row. Square checks (as BD-Rows' repeating subtasks), 44 px rows,
 * tap the title to rename it (Enter saves, Esc cancels), Delete on hover or focus (always on touch).
 * "+ Add subtask" opens one field that stays open: Enter adds and clears it for the next one, Esc or
 * leaving it empty closes it. No success toasts; failures go to `onError`.
 */
export function SubtaskList({
  taskId,
  taskTitle,
  subtasks,
  startAdding = false,
  onError,
  onPendingChange,
  onRemoved,
  onAddClosed,
}: {
  taskId: string;
  taskTitle: string;
  subtasks: ISubTask[];
  /** Open the add field at once (the row's "+ Subtask" button). */
  startAdding?: boolean;
  onError: (message: string) => void;
  /** The parent row disables its own check while a subtask tick is in flight. */
  onPendingChange?: (pending: boolean) => void;
  /** Focus has to go somewhere when a deleted row takes the focused button with it. */
  onRemoved?: () => void;
  /** The add field closed (Esc, or left empty). Return true when the caller moved focus itself. */
  onAddClosed?: () => boolean;
}) {
  const setStatus = useSetSubTaskStatus(taskId);
  const create = useCreateSubTask(taskId);
  const rename = useRenameSubTask(taskId);
  const remove = useDeleteSubTask(taskId);
  const [adding, setAdding] = useState(startAdding);
  const [draft, setDraft] = useState("");
  const [draftError, setDraftError] = useState<string | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const addRef = useRef<HTMLInputElement>(null);
  const addButtonRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (startAdding) setAdding(true);
  }, [startAdding]);
  useEffect(() => {
    if (adding) addRef.current?.focus();
  }, [adding]);
  useEffect(() => {
    onPendingChange?.(setStatus.isPending);
  }, [setStatus.isPending, onPendingChange]);

  const fail = (fallback: string) => (error: unknown) => {
    const failure = failureOf(error);
    if (!isUserFacing(failure)) return;
    const parentStage = (error as { stage?: string }).stage === "parent";
    onError(parentStage ? "Subtask updated, but the task status could not be updated." : failure.message || fallback);
  };

  const closeAdd = () => {
    setAdding(false);
    setDraft("");
    setDraftError(null);
    if (onAddClosed?.()) return;
    // Back to the button that opened the field, so keyboard users don't lose their place.
    requestAnimationFrame(() => addButtonRef.current?.focus());
  };

  const submitAdd = () => {
    const error = subtaskTitleError(draft);
    if (error) {
      setDraftError(error);
      return;
    }
    if (create.isPending) return;
    const title = draft.trim();
    setDraft("");
    setDraftError(null);
    create.mutate(
      { task_id: taskId, title, status: "Pending" },
      {
        onError: (e) => {
          setDraft(title); // give the words back so nothing is lost
          fail("Failed to create subtask")(e);
        },
      }
    );
    addRef.current?.focus();
  };

  const toggle = (s: ISubTask) => {
    if (setStatus.isPending) return;
    const to = s.status === "Complete" ? "Pending" : "Complete";
    if (to === "Complete") {
      const audio = new Audio("/soundfx/3.mp3");
      audio.play().catch(() => undefined);
    }
    setStatus.mutate({ taskId, subtaskId: s.taskSubInstance_id, to }, { onError: fail("Failed to update subtask") });
  };

  const saveRename = (s: ISubTask, raw: string) => {
    setEditingId(null);
    const title = renameToSend(s.title, raw);
    if (!title) {
      const error = raw.trim() === s.title.trim() ? null : subtaskTitleError(raw);
      if (error) onError(error);
      return;
    }
    rename.mutate({ subTaskId: s.taskSubInstance_id, title }, { onError: fail("Failed to rename subtask") });
  };

  const del = (s: ISubTask) => {
    if (remove.isPending) return;
    remove.mutate(s.taskSubInstance_id, { onSuccess: () => onRemoved?.(), onError: fail("Failed to delete subtask") });
  };

  return (
    // The row above opens the editor on click; nothing in here should.
    <div role="presentation" className="ml-8 border-l-2 border-border pb-1 pl-3" onClick={(e) => e.stopPropagation()}>
      {subtasks.length > 0 && (
        <ul aria-label={`Subtasks of ${taskTitle}`}>
          {subtasks.map((s) => {
            const done = s.status === "Complete";
            const pendingTitle =
              rename.isPending && rename.variables?.subTaskId === s.taskSubInstance_id ? rename.variables.title : null;
            const title = pendingTitle ?? s.title;
            return (
              <li key={s.taskSubInstance_id} className="group/sub flex min-h-11 items-center gap-2.5 rounded-control pr-1 hover:bg-surface-sunken">
                {/* A 44 px target around the 20 px square; the square is drawn by the sibling span. */}
                <span className="relative -my-1 -ml-3 -mr-1.5 flex size-11 shrink-0 items-center justify-center">
                  <input
                    id={`sub-${s.taskSubInstance_id}`}
                    type="checkbox"
                    checked={done}
                    disabled={setStatus.isPending}
                    onChange={() => toggle(s)}
                    aria-label={`${title}, ${done ? "done" : "not done"}`}
                    className="peer absolute inset-0 z-10 size-full cursor-pointer appearance-none rounded-control disabled:cursor-default focus-visible:[outline-style:solid] focus-visible:outline-2 focus-visible:-outline-offset-4 focus-visible:outline-focus-ring"
                  />
                  <span
                    aria-hidden="true"
                    className="flex size-5 items-center justify-center rounded-[6px] border border-border-strong bg-surface-raised transition-colors duration-fast peer-checked:border-accent-fill peer-checked:bg-accent-fill peer-checked:[&>svg]:opacity-100 peer-disabled:opacity-45"
                  >
                    <Check strokeWidth={3} className="size-3.5 text-on-accent opacity-0" />
                  </span>
                </span>
                {editingId === s.taskSubInstance_id ? (
                  <RenameField
                    initial={s.title}
                    label={`Rename subtask ${s.title}`}
                    onSave={(v) => saveRename(s, v)}
                    onCancel={() => setEditingId(null)}
                  />
                ) : (
                  <button
                    type="button"
                    onClick={() => setEditingId(s.taskSubInstance_id)}
                    title="Rename"
                    aria-label={`Rename subtask ${title}`}
                    className={cn(
                      "min-h-9 min-w-0 flex-1 cursor-text truncate text-start text-sm leading-5",
                      done ? "text-secondary line-through" : "text-primary"
                    )}
                  >
                    {title}
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => del(s)}
                  aria-label={`Delete subtask ${title}`}
                  title="Delete subtask"
                  className={`flex size-9 shrink-0 items-center justify-center rounded-control text-secondary opacity-0 transition-opacity hover:text-error group-hover/sub:opacity-100 focus-visible:opacity-100 ${TOUCH_SHOWS}`}
                >
                  <X aria-hidden="true" className="size-4" />
                </button>
              </li>
            );
          })}
        </ul>
      )}
      {adding ? (
        <form
          className="py-1"
          onSubmit={(e) => {
            e.preventDefault();
            submitAdd();
          }}
        >
          <div className="flex min-h-11 items-center gap-2">
            <span aria-hidden="true" className="size-5 shrink-0 rounded-[6px] border border-dashed border-border-strong" />
            <label htmlFor={`sub-new-${taskId}`} className="sr-only">
              New subtask for {taskTitle}
            </label>
            <input
              ref={addRef}
              id={`sub-new-${taskId}`}
              value={draft}
              maxLength={SUBTASK_TITLE_MAX}
              onChange={(e) => {
                setDraft(e.target.value);
                if (draftError) setDraftError(null);
              }}
              onKeyDown={(e) => {
                e.stopPropagation();
                if (e.key === "Escape") {
                  e.preventDefault();
                  closeAdd();
                }
              }}
              onBlur={(e) => {
                const next = e.relatedTarget as Node | null;
                if (!draft.trim() && !e.currentTarget.form?.contains(next)) closeAdd();
              }}
              placeholder={SUBTASK_COPY.addPlaceholder}
              autoComplete="off"
              aria-invalid={draftError ? true : undefined}
              aria-describedby={`sub-new-hint-${taskId}`}
              className="min-h-9 min-w-0 flex-1 rounded-field border border-border-strong bg-surface-raised px-2.5 text-sm"
            />
            <Button size="sm" type="submit" aria-disabled={create.isPending || undefined}>
              Add
            </Button>
          </div>
          <p id={`sub-new-hint-${taskId}`} className={cn("pl-7 text-xs leading-4", draftError ? "text-error" : "text-secondary")}>
            {draftError ?? SUBTASK_COPY.addHint}
          </p>
        </form>
      ) : (
        <button
          ref={addButtonRef}
          type="button"
          onClick={() => setAdding(true)}
          className="flex min-h-11 items-center gap-2.5 text-sm text-accent-text hover:underline"
        >
          <Plus aria-hidden="true" className="size-5" />
          {SUBTASK_COPY.add}
        </button>
      )}
    </div>
  );
}

/** Inline rename: Enter or leaving the field saves, Esc cancels. */
function RenameField({
  initial,
  label,
  onSave,
  onCancel,
}: {
  initial: string;
  label: string;
  onSave: (value: string) => void;
  onCancel: () => void;
}) {
  const [value, setValue] = useState(initial);
  const ref = useRef<HTMLInputElement>(null);
  const done = useRef(false);
  useEffect(() => {
    ref.current?.focus();
    ref.current?.select();
  }, []);
  const finish = (save: boolean) => {
    if (done.current) return;
    done.current = true;
    if (save) onSave(value);
    else onCancel();
  };
  return (
    <input
      ref={ref}
      aria-label={label}
      value={value}
      maxLength={SUBTASK_TITLE_MAX}
      onChange={(e) => setValue(e.target.value)}
      onKeyDown={(e) => {
        e.stopPropagation();
        if (e.key === "Enter") {
          e.preventDefault();
          finish(true);
        } else if (e.key === "Escape") {
          e.preventDefault();
          finish(false);
        }
      }}
      onBlur={() => finish(true)}
      autoComplete="off"
      className="min-h-9 min-w-0 flex-1 rounded-field border border-border-strong bg-surface-raised px-2.5 text-sm"
    />
  );
}
