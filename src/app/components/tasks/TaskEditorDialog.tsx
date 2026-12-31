"use client";
import dynamic from "next/dynamic";
import type { IProject } from "@/app/interface/IProject";
import { useWarm } from "@/hooks/useWarm";
import type { TaskEditor } from "./useTaskEditor";

export interface TaskEditorDialogProps {
  editor: TaskEditor;
  projects: IProject[];
  preselectedProject?: IProject | null;
  /** FEAT-24: opened by "Add details": a way back, and a cancel that keeps the text. */
  fromQuickAdd?: { onBack: () => void; onCancel: () => void };
}

/** The form with its rules, so an open form can always be checked (useTaskEditor asks for the rules on save). */
const loadForm = () => Promise.all([import("./TaskEditorForm"), import("@/app/schemas/createTaskSchema")]).then(([form]) => form);
const TaskEditorForm = dynamic(loadForm, { ssr: false });

/** The task editor. PERF-03: its form is a chunk of its own, fetched when the page is idle. */
export default function TaskEditorDialog(props: TaskEditorDialogProps) {
  useWarm(loadForm);
  return props.editor.isOpen ? <TaskEditorForm {...props} /> : null;
}
