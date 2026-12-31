"use client";
import dynamic from "next/dynamic";
import { useWarm } from "@/hooks/useWarm";
import type { ProjectEditor } from "./useProjectEditor";

/** The modal with its rules (useProjectEditor asks for the rules on save). */
const loadModal = () => Promise.all([import("@/app/components/modals/projectModal"), import("@/app/schemas/projectSchema")]).then(([modal]) => modal);
const ProjectModal = dynamic(loadModal, { ssr: false });

/** Renders the ProjectModal with the editor's bindings. PERF-03: a chunk of its own, fetched when the page is idle. */
export default function ProjectEditorDialog({ editor }: { editor: ProjectEditor }) {
  useWarm(loadModal);
  if (!editor.isOpen) return null;
  return (
    <ProjectModal
      errors={editor.formik.errors}
      isOpen={editor.isOpen}
      onClose={editor.close}
      formik={editor.formik}
      submitForm={editor.submit}
      isEdit={editor.isEdit}
    />
  );
}
