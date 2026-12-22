/**
 * UX-06b: the task dialog's Project field. With no project to pick (none of mine, none shared with me) the
 * field is left out, unless the task already sits in a project or the dialog was opened from one.
 */
export function showProjectField({
  optionCount,
  preselected,
  projectId,
}: {
  optionCount: number;
  preselected: boolean;
  projectId?: string | null;
}): boolean {
  return optionCount > 0 || preselected || Boolean(projectId);
}

export interface ProjectFieldOption {
  name: string;
  project_id?: string;
  color?: string;
}

/**
 * UX-08: what the Project field shows. A preselected project wins; else a picked project's own title and colour;
 * else (the dialog opened from a project page, or editing a task that sits in a project) the option whose id
 * the form holds, so the field never looks empty for a task that already belongs to a project.
 */
export function projectFieldValue(
  options: readonly ProjectFieldOption[],
  values: { project_id?: string | null; project_title?: string | null; project_color?: string | null },
  preselected?: { title: string; color?: string | null; project_id: string } | null
): { name: string; color: string; project_id: string } {
  if (preselected) return { name: preselected.title, color: preselected.color ?? "", project_id: preselected.project_id };
  const id = values.project_id ?? "";
  if (values.project_title || !id) return { name: values.project_title ?? "", color: values.project_color ?? "", project_id: id };
  const match = options.find((o) => o.project_id === id);
  return { name: match?.name ?? "", color: match?.color ?? "", project_id: id };
}
