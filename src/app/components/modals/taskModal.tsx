import { ArrowLeft, Loader2, X } from "lucide-react";
import React, { useId, useRef, type RefObject } from "react";
import InputBox from "../inputBox";
import { IProject } from "@/app/interface/IProject";
import type { ITaskFormValues as FormValues } from "@/app/interface/forms/ITaskFormValues";
import type { ITaskFormErrors as FormErrors } from "@/app/interface/forms/ITaskFormErrors";
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogTitle } from "@/app/components/shadcn/dialog";
import type { DescriptionHandle } from "@/app/components/richText/useDescription";
import { Button } from "@/app/components/ui/button";
import { assigneeAfterProjectChange } from "@/app/components/tasks/assignee";
import { projectFieldValue, showProjectField } from "@/app/components/tasks/projectFieldRules";
import { escapesTagList } from "@/app/components/tags/TagsField";
import { QUICK_COPY } from "@/lib/quickAdd";
import { cn } from "@/lib/utils";
import {
  firstInvalidField,
  TASK_DIALOG_CLASSES as C,
  TASK_FIELD_COPY as F,
  taskDialogCopy,
} from "@/app/components/fields/taskDialog";

/** FEAT-09: a project someone shared with me, listed under "Shared with me". */
export interface SharedProjectOption {
  project_id: string;
  title: string;
  color: string;
  owner_username: string;
}

type SaveHandler = () => Promise<Partial<Record<string, unknown>> | void>;

interface taskModalProps {
  onClose: () => void;
  formik: FormikType;
  /** Saves; resolves to the fields to fix when it can't. */
  handleCreateTask: SaveHandler;
  project: IProject[];
  /** FEAT-09: shared projects, shown as a second group in the project picker. */
  sharedProjects?: SharedProjectOption[];
  /** FEAT-09: the Assignee field (it loads the project's members itself). */
  assigneeField?: React.ReactNode;
  /** FEAT-30: the description, and the way to end its edit before the dialog goes. */
  descriptionField: React.ReactNode;
  description: RefObject<DescriptionHandle | null>;
  /** FEAT-26: my tags on the task, after Project. */
  tagsField?: React.ReactNode;
  /** FEAT-22 (editing only): the star at the end of the title line, and the line under it. */
  star?: React.ReactNode;
  starNote?: React.ReactNode;
  /** FEAT-32 (editing only): what it comes after and before, under the title; and a word under Due. */
  order?: React.ReactNode;
  dueNote?: React.ReactNode;
  /** FEAT-25: the Repeat part, last in the form. */
  repeatField?: React.ReactNode;
  /** FEAT-29: the way to the task's comments, above the buttons. */
  comments?: React.ReactNode;
  preselectedProject?: IProject | null;
  /** UX-08: opened from a project or editing: the Project field shows that project and can't change. */
  projectLocked?: boolean;
  isUpdate?: boolean;
  handleUpdateTask: SaveHandler;
  isLoading?: boolean;
  /** UX-06c: Create waits (shows the spinner) while the new task's default assignee is being worked out. */
  submitWaiting?: boolean;
  /** FEAT-24: opened from quick add: "Back to quick add", and the dialog grows out of the pop-up. */
  onBack?: () => void;
}

interface FormikType {
  values: FormValues;
  errors: FormErrors;
  setFieldValue: (
    field: keyof FormValues,
    value: FormValues[keyof FormValues]
  ) => void;
  handleChange: (
    e: React.ChangeEvent<
      HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement
    >
  ) => void;
  setFieldError: (field: keyof FormErrors, message: string) => void;
}

// No dots on these: priority shows a flag (by name), status has no mark.
const priorityOptions = [{ name: "Low" }, { name: "Medium" }, { name: "High" }];
const statusOptions = [{ name: "Pending" }, { name: "Complete" }];

const isoOrNull = (v: string) => (v ? new Date(v).toISOString() : null);

/**
 * R5 (board 14): "Add new task". The same Formik form, editor and save calls as before; only the drawing and
 * the copy changed. Below 600 px wide it is a bottom sheet whose body scrolls while the footer stays.
 */
export default function TaskModal({
  onClose,
  formik,
  handleCreateTask,
  handleUpdateTask,
  project,
  sharedProjects = [],
  assigneeField,
  descriptionField,
  description,
  tagsField,
  star,
  starNote,
  order,
  dueNote,
  repeatField,
  comments,
  preselectedProject,
  projectLocked = false,
  isUpdate,
  isLoading,
  submitWaiting = false,
  onBack,
}: taskModalProps) {
  const busy = Boolean(isLoading) || submitWaiting;
  const formId = useId();
  const formRef = useRef<HTMLFormElement>(null);
  const copy = taskDialogCopy(!!isUpdate);

  const projectOptions = [
    ...project.map((option: IProject) => ({
      name: option.title,
      project_id: option.project_id,
      color: option.color,
    })),
    // Names must be unique in the picker, so a shared project carries its owner.
    ...sharedProjects.map((option) => ({
      name: `${option.title || "Untitled project"} (@${option.owner_username})`,
      project_id: option.project_id,
      color: option.color,
      group: "Shared with me",
    })),
  ];

  // UX-06b: no projects yet, no Project field.
  const hasProjectField = showProjectField({
    optionCount: projectOptions.length,
    preselected: Boolean(preselectedProject),
    projectId: formik.values.project_id,
  });

  /** What is being written in the description is saved first; someone else's text in its way keeps the dialog open. */
  const described = async () => (await description.current?.flush()) ?? true;
  const leave = async (go: () => void) => {
    if (await described()) go();
  };

  // A refused save shows every error at once, then focuses the first invalid field in form order.
  const submit = async () => {
    if (!(await described())) return;
    const invalid = await (isUpdate ? handleUpdateTask() : handleCreateTask());
    const field = invalid && firstInvalidField(invalid);
    if (!field) return;
    formRef.current?.querySelector(`[data-field="${field}"]`)?.querySelector<HTMLElement>("input, textarea, button:not(:disabled)")?.focus();
  };

  const dateValue = (v: string | null) => ({ name: v ? v.toString() : "" });

  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open) void leave(onClose);
      }}
    >
      <DialogContent
        overlayClassName={cn(C.overlay, onBack && C.grownOverlay)}
        className={cn(C.content, onBack && C.grown)}
        onEscapeKeyDown={(e) => {
          if (escapesTagList(e)) e.preventDefault();
        }}
        onKeyDown={(e) => {
          // FEAT-30: E edits the description, outside the fields.
          const field = (e.target as Element).closest("input, textarea, select, [contenteditable], [role=listbox], [role=option], [role=menu], [role=combobox], [aria-haspopup]");
          if (e.key.toLowerCase() !== "e" || e.ctrlKey || e.metaKey || e.altKey || field || e.defaultPrevented) return;
          e.preventDefault();
          description.current?.edit();
        }}
        onOpenAutoFocus={(e) => {
          // From quick add the way back comes first in the form; start at the title instead.
          const title = onBack ? formRef.current?.querySelector<HTMLElement>('[data-field="title"] input') : null;
          if (!title) return;
          e.preventDefault();
          title.focus();
        }}
      >
        <div className={C.header}>
          <div className="flex flex-col gap-0.5">
            {/* A repeating task doesn't fit in one line, so there is no way back from one. */}
            {onBack && formik.values.repeat.choice === "never" ? (
              <Button variant="text" className="self-start" disabled={busy} onClick={() => void leave(onBack)}>
                <ArrowLeft aria-hidden="true" strokeWidth={2} />
                {QUICK_COPY.back}
              </Button>
            ) : null}
            <DialogTitle className={C.title}>{copy.title}</DialogTitle>
            <DialogDescription className={C.description}>{copy.description}</DialogDescription>
          </div>
          <DialogClose asChild>
            <Button variant="ghost" size="icon" aria-label="Close">
              <X aria-hidden="true" strokeWidth={2} />
            </Button>
          </DialogClose>
        </div>

        <form
          ref={formRef}
          id={formId}
          noValidate
          className={C.body}
          onSubmit={(e) => {
            e.preventDefault();
            if (!busy) void submit();
          }}
        >
          <div data-field="title">
            <div className="flex items-start gap-1">
              <div className="min-w-0 flex-1">
                <InputBox
                  type="text"
                  label={F.title.label}
                  placeholder={F.title.placeholder}
                  value={{ name: formik.values.title }}
                  onChange={(e) => formik.setFieldValue("title", e.target.value)}
                  error={formik.errors.title}
                />
              </div>
              {star}
            </div>
            {starNote}
          </div>

          {order}

          <div data-field="description">{descriptionField}</div>

          <div className={hasProjectField ? C.two : undefined}>
            <div data-field="priority" className="min-w-0">
              <InputBox
                type="dropdown"
                label={F.priority.label}
                value={{ name: formik.values.priority }}
                onSelect={(option) => formik.setFieldValue("priority", option.name)}
                placeholder={F.priority.placeholder}
                dropdownptions={priorityOptions}
                error={formik.errors.priority}
              />
            </div>
            {hasProjectField ? (
            <div data-field="project" className="min-w-0">
              <InputBox
                type="dropdown"
                label={F.project.label}
                value={projectFieldValue(projectOptions, formik.values, preselectedProject)}
                onSelect={(option) => {
                  formik.setFieldValue("project_title", option.name);
                  formik.setFieldValue("project_color", option.color ?? "");
                  formik.setFieldValue("project_id", option.project_id ?? "");
                  // FEAT-09: a new project has different people, so the assignee starts over.
                  formik.setFieldValue(
                    "assignee_id",
                    assigneeAfterProjectChange(formik.values.project_id, option.project_id ?? "", formik.values.assignee_id ?? "")
                  );
                }}
                placeholder={F.project.placeholder}
                dropdownptions={projectOptions}
                error={formik.errors.project}
                disabled={Boolean(preselectedProject) || projectLocked}
              />
            </div>
            ) : null}
          </div>

          {tagsField}

          {/* FEAT-09 (not drawn on board 14): the Assignee field on its own row. */}
          {assigneeField}

          {/* UX-06: a new task is always Pending, so Status shows only when editing. */}
          <div className={isUpdate ? C.two : undefined}>
            {isUpdate ? (
            <div data-field="status" className="min-w-0">
              <InputBox
                type="dropdown"
                label={F.status.label}
                value={{ name: formik.values.status }}
                onSelect={(option) => formik.setFieldValue("status", option.name)}
                placeholder={F.status.placeholder}
                dropdownptions={statusOptions}
                error={formik.errors.status}
              />
            </div>
            ) : null}
            <div data-field="due_date" className="min-w-0">
              <InputBox
                type="datewithtime"
                label={F.due.label}
                value={dateValue(formik.values.due_date)}
                onChange={(e) => formik.setFieldValue("due_date", isoOrNull(e.target.value))}
                start={formik.values.start_date}
                onStart={formik.values.repeat.choice === "never" ? (start) => formik.setFieldValue("start_date", start) : undefined}
                placeholder={F.due.placeholder}
                error={formik.errors.due_date}
              />
              {dueNote}
            </div>
          </div>

          {repeatField}
        </form>

        {comments ? <div className="shrink-0 border-t border-border px-4 md:px-6">{comments}</div> : null}
        <div className={C.footer}>
          <DialogClose asChild>
            <Button variant="secondary" className={C.footerButton}>
              {F.cancel}
            </Button>
          </DialogClose>
          <Button
            type="submit"
            form={formId}
            variant="primary"
            className={C.footerButton}
            disabled={busy}
            aria-busy={busy || undefined}
          >
            {/* Pending keeps the label's width: the label stays (transparent) under the spinner. */}
            <span className={busy ? "opacity-0" : undefined}>{copy.submit}</span>
            {busy ? <Loader2 aria-hidden="true" className="absolute animate-spin" /> : null}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
