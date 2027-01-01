"use client";
import type { RefObject } from "react";
import { useLeaveToComments } from "@/app/components/comments/EditorComments";
import { TaskFiles } from "@/app/components/files/TaskFiles";
import { fieldLabelClasses } from "@/app/components/ui/field";
import { DescriptionField } from "@/app/components/richText/DescriptionField";
import { FilesContext } from "@/app/components/richText/filesSlot";
import type { DescriptionHandle } from "@/app/components/richText/useDescription";
import { TASK_FIELD_COPY as F } from "@/app/components/fields/taskDialog";
import type { ITask } from "@/app/interface/ITask";
import { useChecklistSubtasks, useListedDescription, useSaveTaskDescription } from "@/lib/query/description";
import { useSharingEnabled } from "@/lib/sharing";
import type { TaskEditor } from "./useTaskEditor";

const FOLD = 4;
const shared = {
  label: "Description",
  empty: F.description.empty,
  placeholder: F.description.placeholder,
  fold: FOLD,
  heading: <span className={fieldLabelClasses}>Description</span>,
};

/** FEAT-30: the task dialog's description. A task that exists saves it on its own; a new one with the form. */
type Props = { editor: TaskEditor; ref: RefObject<DescriptionHandle | null> };

export function EditorDescription({ editor, ref }: Props) {
  const { values, errors, setFieldValue } = editor.formik;
  const sharing = useSharingEnabled();
  if (editor.task) return <Saved key={editor.task.task_id} task={editor.task} editor={editor} ref={ref} />;
  return (
    // FEAT-31: a task that isn't saved has nowhere to put a file; /demo has no files at all.
    <FilesContext.Provider value={sharing ? "unsaved" : null}>
      <DescriptionField {...shared} ref={ref} text={values.description} onChange={(t) => void setFieldValue("description", t)} error={errors.description} />
    </FilesContext.Provider>
  );
}

function Saved({ task, editor, ref }: Props & { task: ITask }) {
  const listed = useListedDescription(task.task_id);
  const save = useSaveTaskDescription(task.task_id);
  const subtasks = useChecklistSubtasks(task.task_id);
  const sharing = useSharingEnabled();
  const comments = useLeaveToComments(editor, async () => (await ref.current?.flush()) ?? true);
  const description = (
    <DescriptionField
      {...shared}
      ref={ref}
      text={listed ?? task.description ?? ""}
      source={{ id: `task:${task.task_id}`, save, subtasks, toast: editor.toast }}
      presenceOf={sharing && task.project_id ? task.task_id : null}
    />
  );
  if (!sharing) return description;
  return (
    <>
      <TaskFiles task={{ ...task, template_id: task.template_id ?? task.repeat?.template_id }} toast={editor.toast} field={ref} onComment={(id) => void comments.go(id)}>
        {description}
      </TaskFiles>
      {comments.dialog}
    </>
  );
}
