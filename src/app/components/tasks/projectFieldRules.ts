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
