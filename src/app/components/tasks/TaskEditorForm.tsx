"use client";
import { useMemo, useRef, useState } from "react";
import TaskModal, { type SharedProjectOption } from "@/app/components/modals/taskModal";
import { EditorStar, EditorStarNote } from "@/app/components/stars/EditorStar";
import { EditorComments } from "@/app/components/comments/EditorComments";
import { useUploadsFirst } from "@/app/components/files/UploadingDialog";
import { useSharedProjects } from "@/lib/query/chat";
import { useProjectsOverview } from "@/lib/query/queries";
import { useSharingEnabled } from "@/lib/sharing";
import { RepeatField } from "@/app/components/repeating/RepeatField";
import { TagsField } from "@/app/components/tags/TagsField";
import type { DescriptionHandle } from "@/app/components/richText/useDescription";
import { DueAfterNote } from "@/app/components/links/DueAfterNote";
import OrderBox from "@/app/components/links/OrderBox";
import AssigneeSelect from "./AssigneeSelect";
import { selectableProjects } from "./assignee";
import { EditorDescription } from "./EditorDescription";
import type { TaskEditorDialogProps } from "./TaskEditorDialog";

/**
 * The open task editor (TaskEditorDialog loads it). Renders the TaskModal with the editor's bindings. FEAT-09: the project picker also lists the
 * projects shared with me, and an Assignee field appears once a team project is chosen (UX-06; not in /demo).
 */
export default function TaskEditorForm({
  editor,
  projects,
  preselectedProject,
  fromQuickAdd,
}: TaskEditorDialogProps) {

  const sharingEnabled = useSharingEnabled();
  // UX-06c: Create waits while the new task's default assignee is being worked out.
  const [assigneePending, setAssigneePending] = useState(false);
  const shared = useSharedProjects({ enabled: sharingEnabled && editor.isOpen });
  // R3: archived projects (own and shared) are not offered for a new task.
  const overview = useProjectsOverview({ enabled: editor.isOpen });
  const archived = useMemo(
    () =>
      new Set(
        [...(overview.data?.projects ?? []), ...(overview.data?.shared ?? [])]
          .filter((p) => p.status === "archived")
          .map((p) => p.project_id)
      ),
    [overview.data]
  );
  // UX-08: a project the dialog is fixed to stays listed even if it is archived (or else the field reads empty).
  const keepId = editor.projectLocked ? editor.assigneeProjectId : undefined;
  const sharedProjects = useMemo<SharedProjectOption[]>(
    () =>
      selectableProjects(shared.data ?? [], archived, keepId).map((p) => ({
        project_id: p.project_id,
        title: p.title,
        color: p.color,
        owner_username: p.owner_username,
      })),
    [shared.data, archived, keepId]
  );
  const ownProjects = useMemo(() => selectableProjects(projects, archived, keepId), [projects, archived, keepId]);

  const { values, setFieldValue } = editor.formik;
  const description = useRef<DescriptionHandle>(null);
  const uploading = useUploadsFirst(editor.task?.task_id, fromQuickAdd?.onCancel ?? editor.close);
  return (
    <>
    <TaskModal
      onClose={uploading.close}
      onBack={fromQuickAdd?.onBack}
      formik={editor.formik}
      description={description}
      descriptionField={<EditorDescription editor={editor} ref={description} />}
      handleCreateTask={editor.submit}
      handleUpdateTask={editor.submit}
      project={ownProjects}
      sharedProjects={sharingEnabled ? sharedProjects : []}
      assigneeField={
        <AssigneeSelect
          projectId={editor.assigneeProjectId}
          value={values.assignee_id ?? ""}
          onChange={(id) => setFieldValue("assignee_id", id)}
          isRecurring={editor.startsRepeating}
          creating={editor.mode === "create"}
          disabled={editor.isLoading}
          onPendingChange={setAssigneePending}
        />
      }
      tagsField={<TagsField value={values.tags ?? []} onChange={(names) => setFieldValue("tags", names)} disabled={editor.isLoading} />}
      star={editor.task ? <EditorStar task={editor.task} /> : null}
      starNote={
        editor.task ? (
          <EditorStarNote
            task={editor.task}
            projectTitle={[...projects, ...(shared.data ?? [])].find((p) => p.project_id === editor.task?.project_id)?.title}
          />
        ) : null
      }
      order={
        sharingEnabled && editor.task ? (
          <div className="rounded-control border border-border p-3">
            <p className="mb-2 text-sm font-bold leading-5 text-primary">Order</p>
            <OrderBox task={editor.task} onLeave={uploading.close} />
          </div>
        ) : null
      }
      dueNote={editor.task ? <DueAfterNote taskId={editor.task.task_id} links={editor.task.links} due={values.due_date} onMove={(to) => setFieldValue("due_date", to)} /> : null}
      repeatField={editor.repeat ? <RepeatField {...editor.repeat} onChange={(d) => setFieldValue("repeat", d)} /> : null}
      comments={sharingEnabled && editor.task ? <EditorComments editor={editor} described={async () => (await description.current?.flush()) ?? true} /> : null}
      preselectedProject={preselectedProject}
      projectLocked={editor.projectLocked}
      isUpdate={editor.mode === "update"}
      isLoading={editor.isLoading}
      submitWaiting={editor.mode === "create" && assigneePending}
    />
    {uploading.dialog}
    </>
  );
}
