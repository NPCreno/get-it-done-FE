import React, { useEffect, useId, useRef } from "react";
import { ArrowLeft, Loader2, X } from "lucide-react";
import InputBox from "../inputBox";
import { IProject } from "@/app/interface/IProject";
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogTitle } from "@/app/components/shadcn/dialog";
import { Button } from "@/app/components/ui/button";
import { Switch } from "@/app/components/ui/controls";
import { assigneeAfterProjectChange } from "@/app/components/tasks/assignee";
import { projectFieldValue, showProjectField } from "@/app/components/tasks/projectFieldRules";
import { QUICK_COPY } from "@/lib/quickAdd";
import { cn } from "@/lib/utils";
import { FIELD_LABEL } from "@/app/components/fields/fieldRules";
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

interface taskModalProps {
  onClose: () => void;
  formik: FormikType;
  handleCreateTask: (values: FormValues) => void;
  project: IProject[];
  /** FEAT-09: shared projects, shown as a second group in the project picker. */
  sharedProjects?: SharedProjectOption[];
  /** FEAT-09: the Assignee field (it loads the project's members itself). */
  assigneeField?: React.ReactNode;
  /** FEAT-22 (editing only): the star at the end of the title line, and the line under it. */
  star?: React.ReactNode;
  starNote?: React.ReactNode;
  preselectedProject?: IProject | null;
  /** UX-08: opened from a project or editing: the Project field shows that project and can't change. */
  projectLocked?: boolean;
  isUpdate?: boolean;
  handleUpdateTask: (values: FormValues) => void;
  isLoading?: boolean;
  /** UX-06c: Create waits (shows the spinner) while the new task's default assignee is being worked out. */
  submitWaiting?: boolean;
  /** FEAT-24: opened from quick add: "Back to quick add", and the dialog grows out of the pop-up. */
  onBack?: () => void;
}

interface FormValues {
  title: string;
  description: string;
  priority: string;
  project: string;
  project_id: string;
  project_title: string;
  project_color: string;
  status: string;
  due_date: string | null;
  isRecurring: boolean;
  repeat_every: string;
  repeat_days: string[];
  start_date: string | null;
  end_date: string | null;
  assignee_id?: string;
}

interface FormErrors {
  title?: string;
  description?: string;
  priority?: string;
  project?: string;
  project_id?: string;
  project_title?: string;
  project_color?: string;
  status?: string;
  due_date?: string;
  isRecurring?: string;
  repeat_every?: string;
  repeat_days?: string[] | string;
  start_date?: string;
  end_date?: string;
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

// No dots on these: priority shows a flag (by name), status and repeat have no mark.
const priorityOptions = [{ name: "Low" }, { name: "Medium" }, { name: "High" }];
const statusOptions = [{ name: "Pending" }, { name: "Complete" }];
const repeatEveryOptions = [{ name: "Day" }, { name: "Week" }, { name: "Month" }];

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
  star,
  starNote,
  preselectedProject,
  projectLocked = false,
  isUpdate,
  isLoading,
  submitWaiting = false,
  onBack,
}: taskModalProps) {
  const busy = Boolean(isLoading) || submitWaiting;
  const formId = useId();
  const repeatId = useId();
  const formRef = useRef<HTMLFormElement>(null);
  const focusPending = useRef(false);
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

  const clearAllData = () => {
    formik.setFieldValue("title", "");
    formik.setFieldValue("description", "");
    formik.setFieldValue("priority", "");
    formik.setFieldValue("project", "");
    formik.setFieldValue("status", "");
    formik.setFieldValue("due_date", null);
    formik.setFieldValue("isRecurring", false);
    formik.setFieldValue("repeat_every", "");
    formik.setFieldValue("repeat_days", []);
    formik.setFieldValue("start_date", null);
    formik.setFieldValue("end_date", null);
    formik.setFieldError("title", "");
    formik.setFieldError("description", "");
    formik.setFieldError("priority", "");
    formik.setFieldError("project", "");
    formik.setFieldError("status", "");
    formik.setFieldError("due_date", "");
  };

  // A failed Create shows every error at once, then focuses the first invalid field in form order.
  useEffect(() => {
    if (!focusPending.current) return;
    focusPending.current = false;
    const field = firstInvalidField(formik.errors as Record<string, unknown>);
    if (!field) return;
    const box = formRef.current?.querySelector(`[data-field="${field}"]`);
    box?.querySelector<HTMLElement>("input, textarea, button:not(:disabled)")?.focus();
  }, [formik.errors]);

  const submit = () => {
    focusPending.current = true;
    if (isUpdate) handleUpdateTask(formik.values);
    else handleCreateTask(formik.values);
  };

  const dateValue = (v: string | null) => ({ name: v ? v.toString() : "" });

  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open) {
          clearAllData();
          onClose();
        }
      }}
    >
      <DialogContent
        overlayClassName={cn(C.overlay, onBack && C.grownOverlay)}
        className={cn(C.content, onBack && C.grown)}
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
            {onBack && !formik.values.isRecurring ? (
              <Button variant="text" className="self-start" disabled={busy} onClick={onBack}>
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
            if (!busy) submit();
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

          <div data-field="description">
            <InputBox
              type="textarea"
              label={F.description.label}
              placeholder={F.description.placeholder}
              value={{ name: formik.values.description }}
              onChange={(e) => formik.setFieldValue("description", e.target.value)}
              error={formik.errors.description}
            />
          </div>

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
                placeholder={F.due.placeholder}
                error={formik.errors.due_date}
              />
            </div>
          </div>

          {!isUpdate && (
            <div>
              <div className={C.repeatRow}>
                <div>
                  <p id={`${repeatId}-t`} className={FIELD_LABEL}>
                    {F.repeatTitle}
                  </p>
                  <p className="font-body text-sm leading-5 text-secondary">{F.repeatLine}</p>
                </div>
                <Switch
                  checked={formik.values.isRecurring}
                  onCheckedChange={(on) => formik.setFieldValue("isRecurring", on)}
                  labelledBy={`${repeatId}-t`}
                />
              </div>

              {formik.values.isRecurring && (
                <div className={C.repeatBody}>
                  <div className={C.two}>
                    <div data-field="repeat_every" className="min-w-0">
                      <InputBox
                        type="dropdown"
                        label={F.repeatEvery.label}
                        value={{ name: formik.values.repeat_every }}
                        onSelect={(option) => formik.setFieldValue("repeat_every", option.name)}
                        placeholder={F.repeatEvery.placeholder}
                        dropdownptions={repeatEveryOptions}
                        error={formik.errors.repeat_every}
                      />
                    </div>
                    <div data-field="repeat_days" className="min-w-0">
                      <InputBox
                        type="weekdayselector"
                        label={F.repeatDays.label}
                        value={{ name: formik.values.repeat_days.join(",") }}
                        onChange={(e) =>
                          formik.setFieldValue("repeat_days", e.target.name ? e.target.name.split(",").filter(Boolean) : [])
                        }
                        placeholder={F.repeatDays.placeholder}
                        error={
                          Array.isArray(formik.errors.repeat_days)
                            ? formik.errors.repeat_days.join(", ")
                            : formik.errors.repeat_days
                        }
                        disabled={formik.values.repeat_every !== "Week"}
                      />
                    </div>
                  </div>

                  <div className={C.two}>
                    <div data-field="start_date" className="min-w-0">
                      <InputBox
                        type="date"
                        label={F.start.label}
                        value={dateValue(formik.values.start_date)}
                        onChange={(e) => formik.setFieldValue("start_date", isoOrNull(e.target.value))}
                        placeholder={F.start.placeholder}
                        error={formik.errors.start_date}
                      />
                    </div>
                    <div data-field="end_date" className="min-w-0">
                      <InputBox
                        type="date"
                        label={F.end.label}
                        value={dateValue(formik.values.end_date)}
                        onChange={(e) => formik.setFieldValue("end_date", isoOrNull(e.target.value))}
                        placeholder={F.end.placeholder}
                        error={formik.errors.end_date}
                      />
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}
        </form>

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
