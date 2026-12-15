import type { ChatMembers } from "@/app/contracts/responses";

/**
 * FEAT-09 pure rules for task assignment: the select's options and visibility, the edit-save
 * decision and the row labels. Who may delete or assign is decided by the server, never here.
 */

/** The form value for "Unassigned". */
export const UNASSIGNED = "";

export const RECURRING_ASSIGNEE_HINT = "Each repeat starts unassigned.";
export const ASSIGNEE_PARTIAL_FAILURE = "Task saved, but the assignee couldn't be changed.";

export interface AssigneeOption {
  value: string;
  label: string;
}

/** Unassigned, then the owner, then the members (no duplicates); me marked "(you)". */
export function assigneeOptions(people: ChatMembers | undefined, meId: string | undefined): AssigneeOption[] {
  const options: AssigneeOption[] = [{ value: UNASSIGNED, label: "Unassigned" }];
  if (!people) return options;
  const seen = new Set<string>();
  for (const p of [people.owner, ...people.members]) {
    if (seen.has(p.user_id)) continue;
    seen.add(p.user_id);
    options.push({ value: p.user_id, label: p.user_id === meId ? `${p.username} (you)` : p.username });
  }
  return options;
}

/** The select shows only for a chosen project, never for a recurring task, and not in the demo. */
export function showAssigneeSelect(v: { projectId: string | undefined; isRecurring: boolean; sharingEnabled: boolean }): boolean {
  return v.sharingEnabled && !!v.projectId && !v.isRecurring;
}

/** The recurring hint shows instead of the select when a recurring task has a project. */
export function showRecurringAssigneeHint(v: { projectId: string | undefined; isRecurring: boolean; sharingEnabled: boolean }): boolean {
  return v.sharingEnabled && !!v.projectId && v.isRecurring;
}

/** UX-06: a team project has someone besides its owner (a shared project always does: me). */
export function isTeamProject(people: ChatMembers | undefined): boolean {
  return !!people && people.members.some((m) => m.user_id !== people.owner.user_id);
}

/**
 * UX-06: what the editor shows for the assignee. Members load only when `showAssigneeSelect` or
 * `showRecurringAssigneeHint` says so; then the field (or the recurring hint) shows only for a team
 * project. A solo project shows nothing; an older task there that still carries an assignee gets only a way
 * to clear it ("clear", UX-06c). While the members load (`team` undefined) nothing shows, so the field
 * never flickers in.
 */
export function assigneeFieldMode(v: {
  projectId: string | undefined;
  isRecurring: boolean;
  sharingEnabled: boolean;
  team: boolean | undefined;
  value: string;
}): "select" | "clear" | "hint" | "none" {
  if (showRecurringAssigneeHint(v)) return v.team ? "hint" : "none";
  if (!showAssigneeSelect(v)) return "none";
  if (v.team) return "select";
  return v.team === false && v.value !== UNASSIGNED ? "clear" : "none";
}

/**
 * UX-06: a new task in a team project starts assigned to me. Only once per project in an editing
 * session (`autoAssignedFor`), so choosing Unassigned afterwards sticks. Returns the id to set, or null.
 */
export function autoAssignee(v: {
  creating: boolean;
  team: boolean | undefined;
  isRecurring: boolean;
  projectId: string | undefined;
  value: string;
  meId: string | undefined;
  autoAssignedFor: string | undefined;
}): string | null {
  if (!v.creating || !v.team || v.isRecurring || !v.projectId || !v.meId) return null;
  if (v.autoAssignedFor === v.projectId || v.value !== UNASSIGNED) return null;
  return v.meId;
}

/**
 * UX-06c: a new, non-recurring task in a project that may be a team project waits before it can be created,
 * so it never goes out unassigned while "assign to me" is still being decided: while the members are being
 * fetched (`membersLoading`: a disabled or failed query is not loading, so Create is never held for good), and
 * while a default is due but not yet in the form (`defaultDue`: `autoAssignee` returned an id).
 */
export function assigneeDefaultPending(v: {
  creating: boolean;
  isRecurring: boolean;
  eligible: boolean;
  membersLoading: boolean;
  defaultDue: boolean;
}): boolean {
  return v.creating && !v.isRecurring && v.eligible && (v.membersLoading || v.defaultDue);
}

/**
 * Edit save: whether to call `PATCH /tasks/:id/assignee` after the field update. Only when the task
 * has a project and the chosen assignee differs from the one it had.
 */
export function assigneeChange(
  original: string | null | undefined,
  chosen: string | undefined,
  projectId: string | null | undefined
): { changed: false } | { changed: true; assigneeId: string | null } {
  if (!projectId || chosen === undefined) return { changed: false };
  const next = chosen === UNASSIGNED ? null : chosen;
  return (original ?? null) === next ? { changed: false } : { changed: true, assigneeId: next };
}

/** Up to two initials from a username ("ana.cruz" -> "AC", "bo" -> "BO"). */
export function initialsOf(username: string): string {
  const parts = username.split(/[^A-Za-z0-9]+/).filter(Boolean);
  if (parts.length >= 2) return (parts[0][0] + parts[1][0]).toUpperCase();
  return (parts[0] ?? username).slice(0, 2).toUpperCase() || "?";
}

/** The row chip: nothing when unassigned; "You" when it's me, else "Assigned to <username>". */
export function assigneeChip(
  task: { assignee_id?: string | null; assignee_username?: string | null },
  meId: string | undefined
): { initials: string; text: string } | null {
  if (!task.assignee_id) return null;
  const name = task.assignee_username || "someone";
  return { initials: initialsOf(name), text: task.assignee_id === meId ? "You" : `Assigned to ${name}` };
}

/**
 * "in <project> · <owner>" for a task from someone else's project, else null. The backend sends
 * the owner for every task with a project (mine too), so it is compared with my username; while
 * that is unknown nothing is shown.
 */
export function sharedProjectLabel(
  task: { project_title?: string | null; project_owner_username?: string | null },
  myUsername: string | undefined
): string | null {
  if (!task.project_owner_username || !myUsername || task.project_owner_username === myUsername) return null;
  return `in ${task.project_title || "a shared project"} · ${task.project_owner_username}`;
}

/** Whether to offer Delete: exactly the server's `can_delete` (absent from an old backend = yes). */
export function canDeleteTask(task: { can_delete?: boolean }): boolean {
  return task.can_delete !== false;
}

/** A different project has different people, so the assignee starts over; the same one keeps it. */
export function assigneeAfterProjectChange(previousProjectId: string, nextProjectId: string, assignee: string): string {
  return previousProjectId === nextProjectId ? assignee : UNASSIGNED;
}

/**
 * R3: the task creator no longer offers ARCHIVED projects for a new task. A task already in one keeps showing
 * it (`keepId`, the edited task's project). `archived` comes from the projects overview; unknown = offered.
 */
export function selectableProjects<T extends { project_id: string }>(
  projects: readonly T[],
  archived: ReadonlySet<string>,
  keepId?: string | null
): T[] {
  return projects.filter((p) => !archived.has(p.project_id) || p.project_id === keepId);
}
