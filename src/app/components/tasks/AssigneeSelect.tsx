"use client";
import { useEffect, useId, useRef } from "react";
import { FieldSelect } from "@/app/components/dropdown";
import { FIELD_LABEL } from "@/app/components/fields/fieldRules";
import { Button } from "@/app/components/ui/button";
import { FieldHint } from "@/app/components/ui/field";
import { useChatMembers } from "@/lib/query/chat";
import { useSessionUserId } from "@/lib/query/queries";
import { useSharingEnabled } from "@/lib/sharing";
import {
  assigneeDefaultPending,
  assigneeFieldMode,
  assigneeOptions,
  autoAssignee,
  isTeamProject,
  RECURRING_ASSIGNEE_HINT,
  showAssigneeSelect,
  showRecurringAssigneeHint,
} from "./assignee";

interface AssigneeSelectProps {
  /** The task's project; without one there is nothing to assign. */
  projectId: string | undefined;
  /** The form value: a user id, or "" for Unassigned. */
  value: string;
  onChange: (assigneeId: string) => void;
  isRecurring: boolean;
  /** UX-06: a new task; in a team project it starts assigned to me. */
  creating?: boolean;
  disabled?: boolean;
  /**
   * UX-06c: true while a new task's default assignee is still being worked out (the members are loading),
   * so the editor holds Create until it is known. A failed load ends the wait (the field shows the error).
   */
  onPendingChange?: (pending: boolean) => void;
}

/**
 * FEAT-09: the task editor's Assignee field. UX-06: shown only for a team project (one with members);
 * a solo project has nobody else to assign. The options are Unassigned, the owner and the members
 * (`useChatMembers`), with "(you)" marked. A new task in a team project starts assigned to me. A
 * recurring task in a team project shows a hint instead: each repeat starts unassigned.
 */
export default function AssigneeSelect({
  projectId,
  value,
  onChange,
  isRecurring,
  creating = false,
  disabled,
  onPendingChange,
}: AssigneeSelectProps) {
  const sharingEnabled = useSharingEnabled();
  const eligible =
    showAssigneeSelect({ projectId, isRecurring, sharingEnabled }) || showRecurringAssigneeHint({ projectId, isRecurring, sharingEnabled });
  const members = useChatMembers(projectId, { enabled: eligible });
  const me = useSessionUserId();
  const id = useId();
  const team = members.data ? isTeamProject(members.data) : undefined;
  const mode = assigneeFieldMode({ projectId, isRecurring, sharingEnabled, team, value });

  // UX-06: once the members say it's a team project, a new task is assigned to me (once per project).
  const autoAssignedFor = useRef<string | undefined>(undefined);
  useEffect(() => {
    if (team === undefined || !projectId) return;
    const target = autoAssignee({ creating, team, isRecurring, projectId, value, meId: me, autoAssignedFor: autoAssignedFor.current });
    // UX-06c: the project counts as decided only once my id is known, so a late session id still assigns me.
    if (!isRecurring && me) autoAssignedFor.current = projectId;
    if (target) onChange(target);
  }, [creating, team, isRecurring, projectId, value, me, onChange]);

  const pending = assigneeDefaultPending({ creating, isRecurring, eligible, membersPending: members.isPending });
  useEffect(() => {
    onPendingChange?.(pending);
  }, [pending, onPendingChange]);
  useEffect(() => () => onPendingChange?.(false), [onPendingChange]);

  if (mode === "hint") {
    return <p className="font-body text-sm leading-5 text-secondary">{RECURRING_ASSIGNEE_HINT}</p>;
  }
  if (mode === "none") {
    // UX-06c: a failed member load is not a solo project; say so, with a way to try again.
    if (eligible && members.isError && team === undefined) {
      return (
        <div className="flex flex-wrap items-center gap-2">
          <FieldHint tone="error">Couldn&apos;t load the project&apos;s members, so you can&apos;t pick an assignee yet.</FieldHint>
          <Button variant="text" size="sm" onClick={() => void members.refetch()}>
            Try again
          </Button>
        </div>
      );
    }
    return null;
  }

  const options = assigneeOptions(members.data, me);
  // Keep a chosen person selectable while the list loads, so the value never jumps.
  const known = options.some((o) => o.value === value);
  const all = known ? options : [...options, { value, label: members.isPending ? "Loading…" : "Current assignee" }];
  const labelId = `${id}-label`;
  const errorId = `${id}-error`;
  // R5: the kit dropdown with board 14's label style (the field itself is not drawn on board 14).
  return (
    <div className="flex w-full min-w-0 flex-col gap-1.5">
      <span id={labelId} className={FIELD_LABEL}>
        Assignee
      </span>
      <FieldSelect
        id={id}
        labelId={labelId}
        errorId={members.isError ? errorId : undefined}
        options={all}
        value={value}
        onValueChange={onChange}
        placeholder="Unassigned"
        disabled={disabled}
      />
      {members.isError && (
        <FieldHint tone="error" id={errorId}>
          Couldn&apos;t load the project&apos;s members.
        </FieldHint>
      )}
    </div>
  );
}
