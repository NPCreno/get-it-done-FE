"use client";
import { useId } from "react";
import { FieldSelect } from "@/app/components/dropdown";
import { FIELD_LABEL } from "@/app/components/fields/fieldRules";
import { FieldHint } from "@/app/components/ui/field";
import { useChatMembers } from "@/lib/query/chat";
import { useSessionUserId } from "@/lib/query/queries";
import { useSharingEnabled } from "@/lib/sharing";
import { assigneeOptions, RECURRING_ASSIGNEE_HINT, showAssigneeSelect, showRecurringAssigneeHint } from "./assignee";

interface AssigneeSelectProps {
  /** The task's project; without one there is nothing to assign. */
  projectId: string | undefined;
  /** The form value: a user id, or "" for Unassigned. */
  value: string;
  onChange: (assigneeId: string) => void;
  isRecurring: boolean;
  disabled?: boolean;
}

/**
 * FEAT-09: the task editor's Assignee field. Shown only once a project is chosen; the options are
 * Unassigned, the owner and the members (`useChatMembers`), with "(you)" marked. A recurring task
 * shows a hint instead: each repeat starts unassigned.
 */
export default function AssigneeSelect({ projectId, value, onChange, isRecurring, disabled }: AssigneeSelectProps) {
  const sharingEnabled = useSharingEnabled();
  const visible = showAssigneeSelect({ projectId, isRecurring, sharingEnabled });
  const members = useChatMembers(projectId, { enabled: visible });
  const me = useSessionUserId();
  const id = useId();

  if (showRecurringAssigneeHint({ projectId, isRecurring, sharingEnabled })) {
    return <p className="font-body text-sm leading-5 text-secondary">{RECURRING_ASSIGNEE_HINT}</p>;
  }
  if (!visible) return null;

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
