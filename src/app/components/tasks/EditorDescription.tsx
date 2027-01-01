"use client";
import type { Ref } from "react";
import { fieldLabelClasses } from "@/app/components/ui/field";
import { DescriptionField } from "@/app/components/richText/DescriptionField";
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
export function EditorDescription({ editor, ref }: { editor: TaskEditor; ref: Ref<DescriptionHandle> }) {
  const { values, errors, setFieldValue } = editor.formik;
  if (editor.task) return <Saved key={editor.task.task_id} task={editor.task} editor={editor} ref={ref} />;
  return <DescriptionField {...shared} ref={ref} text={values.description} onChange={(t) => void setFieldValue("description", t)} error={errors.description} />;
}

function Saved({ task, editor, ref }: { task: ITask; editor: TaskEditor; ref: Ref<DescriptionHandle> }) {
  const listed = useListedDescription(task.task_id);
  const save = useSaveTaskDescription(task.task_id);
  const subtasks = useChecklistSubtasks(task.task_id);
  const sharing = useSharingEnabled();
  return (
    <DescriptionField
      {...shared}
      ref={ref}
      text={listed ?? task.description ?? ""}
      source={{ id: `task:${task.task_id}`, save, subtasks, toast: editor.toast }}
      presenceOf={sharing && task.project_id ? task.task_id : null}
    />
  );
}
