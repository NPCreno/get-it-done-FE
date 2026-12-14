"use client";
import React, { useId } from "react";
import { Dialog } from "@/app/components/ui/overlay";
import { Button } from "@/app/components/ui/button";
import { FieldHint, Input, TextField, controlClasses, fieldLabelClasses } from "@/app/components/ui/field";
import { ColorTiles } from "@/app/components/projects/ColorTiles";
import { cn } from "@/lib/utils";
import { toIso } from "@/app/contracts/mappers";

interface ProjectModalProps {
  isOpen: boolean;
  onClose: () => void;
  errors: FormErrors;
  formik: FormikType;
  submitForm: () => void;
  isEdit: boolean;
}

interface FormValues {
  title: string;
  description: string;
  color: string;
  colorLabel: string;
  due_date: string | null;
}

interface FormErrors {
  title?: string;
  description?: string;
  color?: string;
  colorLabel?: string;
  due_date?: string;
}

interface FormikType {
  values: FormValues;
  errors: FormErrors;
  setFieldValue: (field: keyof FormValues, value: FormValues[keyof FormValues]) => void;
  handleChange: (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => void;
}

/** "2026-11-30" (the local day) for a date input, from the stored ISO string. */
function localInputValue(iso: string | null): string {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

/** The picked day at local midnight, as the old calendar picker saved it (`toIso`, BUG-09b). */
function isoFromInput(value: string): string | null {
  return toIso(value) ?? null;
}

/**
 * The project editor (R3: restyled with the kit; the fields, the validation and the copy of the old modal are
 * kept). Used for "New project" on the list and "Edit details" on the project page.
 */
export default function ProjectModal({ isOpen, onClose, formik, errors, submitForm, isEdit }: ProjectModalProps) {
  const descriptionId = useId();
  const descriptionHint = `${descriptionId}-hint`;
  const dueId = useId();
  const dueHint = `${dueId}-hint`;
  if (!isOpen) return null;

  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
      title={isEdit ? "Edit Project" : "Create New Project"}
      description={isEdit ? "Edit your project" : "Add a new project to organize your tasks."}
      className="max-w-[520px] gap-4"
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button onClick={() => submitForm()}>{isEdit ? "Update" : "Create"}</Button>
        </>
      }
    >
      <form
        className="flex min-w-0 flex-col gap-4"
        noValidate
        onSubmit={(e) => {
          e.preventDefault();
          submitForm();
        }}
      >
        <TextField
          label="Project Title"
          placeholder="Enter Project title"
          value={formik.values.title}
          onChange={(e) => formik.setFieldValue("title", e.target.value)}
          error={errors.title}
        />
        <div className="flex flex-col gap-1.5">
          <label htmlFor={descriptionId} className={fieldLabelClasses}>
            Description
          </label>
          <textarea
            id={descriptionId}
            rows={3}
            placeholder="Enter description (optional)"
            value={formik.values.description}
            onChange={(e) => formik.setFieldValue("description", e.target.value)}
            aria-invalid={errors.description ? true : undefined}
            aria-describedby={errors.description ? descriptionHint : undefined}
            className={cn(controlClasses(Boolean(errors.description)), "py-2.5")}
          />
          {errors.description ? (
            <FieldHint tone="error" id={descriptionHint}>
              {errors.description}
            </FieldHint>
          ) : null}
        </div>
        <ColorTiles
          value={formik.values.colorLabel}
          onPick={(picked) => {
            formik.setFieldValue("color", picked.color);
            formik.setFieldValue("colorLabel", picked.name);
          }}
          error={errors.color}
        />
        <div className="flex min-w-0 flex-col gap-1.5">
          <div className="flex min-h-5 items-center justify-between gap-2">
            <label htmlFor={dueId} className={fieldLabelClasses}>
              Due Date
            </label>
            {/* UX-06: phones' date pickers (iOS) have no way to empty the field, so clearing is a button. */}
            {formik.values.due_date ? (
              <Button
                variant="text"
                size="sm"
                className="min-h-5 text-sm"
                aria-label="Clear due date"
                onClick={() => formik.setFieldValue("due_date", null)}
              >
                Clear
              </Button>
            ) : null}
          </div>
          <Input
            id={dueId}
            type="date"
            value={localInputValue(formik.values.due_date)}
            onChange={(e) => formik.setFieldValue("due_date", isoFromInput(e.target.value))}
            invalid={Boolean(errors.due_date)}
            aria-describedby={errors.due_date ? dueHint : undefined}
          />
          {errors.due_date ? (
            <FieldHint tone="error" id={dueHint}>
              {errors.due_date}
            </FieldHint>
          ) : null}
        </div>
        {/* Enter in a field submits, as the buttons below do. */}
        <button type="submit" hidden aria-hidden="true" tabIndex={-1} />
      </form>
    </Dialog>
  );
}
