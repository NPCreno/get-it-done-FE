"use client";
import type { ITask } from "@/app/interface/ITask";
import { useCachedStar } from "@/lib/query/stars";
import { editorStarNote } from "@/lib/stars";
import { StarButton } from "./StarButton";
import { useTaskStar } from "./useTaskStar";

/** FEAT-22: the star at the end of the editor's title line. It saves at once, apart from the form. */
export function EditorStar({ task }: { task: ITask }) {
  const star = useTaskStar(task, useCachedStar(task));
  // The label (20 px) and its gap (6 px) sit above the title's control.
  return <StarButton taskId={task.task_id} title={task.title} starred={star.starred} onToggle={star.toggle} size="editor" className="mt-[26px]" />;
}

/** "Starred · stays at the top of Today and Launch", under the title. */
export function EditorStarNote({ task, projectTitle }: { task: ITask; projectTitle?: string | null }) {
  return useCachedStar(task) ? (
    <p className="mt-1.5 text-sm leading-5 text-secondary">{editorStarNote(projectTitle ?? task.project_title)}</p>
  ) : null;
}
