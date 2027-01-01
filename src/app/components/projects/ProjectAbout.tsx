"use client";
import { DescriptionField } from "@/app/components/richText/DescriptionField";
import UnreadBadge from "@/app/components/chat/UnreadBadge";
import { Button } from "@/app/components/ui/button";
import { fieldLabelClasses } from "@/app/components/ui/field";
import { Avatar } from "@/app/components/ui/display";
import type { ChatMember, ProjectSummary } from "@/app/contracts/responses";
import type { ToastController } from "@/hooks/toastController";
import { useSaveProjectDescription } from "@/lib/query/description";
import { lastWorkedLabel, shortDate } from "@/lib/whenLabel";
import { HEADING } from "./ProjectRow";
import { membersPreview } from "./projectPage";

export interface AboutProps {
  summary: ProjectSummary;
  now: Date;
  isOwner: boolean;
  /** The owner and the members (FEAT-05), when sharing is on; null hides the row. */
  people: ChatMember[] | null;
  unread: number;
  toast: ToastController;
  onEdit: () => void;
  onManageMembers: () => void;
  onOpenChat: (() => void) | null;
  /** BUG-10: how many repeating tasks the project has ("Repeating: 4"); hidden at 0. */
  repeating?: number;
}

/**
 * Board 09's "About this project" aside. The description, then a `dl` (Started, Aiming for, Sessions, Last worked
 * on; each hidden when it has nothing), then "Edit details" (owner). Not drawn, kept features under it: the
 * members (up to five avatars, "+n", "Manage" for the owner) and "Open chat" with the unread count.
 */
export function ProjectAbout({ summary, now, isOwner, people, unread, toast, onEdit, onManageMembers, onOpenChat, repeating = 0 }: AboutProps) {
  const save = useSaveProjectDescription(summary.project_id);
  const rows: [string, string][] = [["Started", shortDate(summary.createdAt, now)]];
  if (summary.due_date) rows.push(["Aiming for", shortDate(summary.due_date, now)]);
  if (summary.sessions > 0) rows.push(["Sessions", `${summary.sessions} this project`]);
  if (summary.lastWorkedAt) rows.push(["Last worked on", lastWorkedLabel(summary.lastWorkedAt, now)]);
  if (repeating > 0) rows.push(["Repeating", String(repeating)]);
  const preview = people ? membersPreview(people) : null;

  return (
    <aside aria-labelledby="about-h" className="flex flex-col gap-4">
      <h2 id="about-h" className={HEADING}>
        About this project
      </h2>
      {summary.description || isOwner ? (
        <div className="max-w-[60ch]">
          <DescriptionField
            key={summary.project_id}
            label="Description"
            heading={<span className={fieldLabelClasses}>Description</span>}
            empty="Add details, a link or a checklist…"
            placeholder="Write, or type / for more"
            fold={3}
            text={summary.description ?? ""}
            source={{ id: `project:${summary.project_id}`, save, toast }}
            canEdit={isOwner}
          />
        </div>
      ) : null}
      <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-2.5 text-sm leading-5">
        {rows.map(([dt, dd]) => (
          <div key={dt} className="contents">
            <dt className="text-secondary">{dt}</dt>
            <dd className="font-bold">{dd}</dd>
          </div>
        ))}
      </dl>
      {isOwner ? (
        <Button variant="secondary" className="self-start" onClick={onEdit}>
          Edit details
        </Button>
      ) : null}
      {preview ? (
        <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
          <span className="text-sm leading-5 text-secondary">Members</span>
          <ul aria-label="Members" className="flex items-center">
            {preview.shown.map((p) => (
              <li key={p.user_id} className="-ml-2 first:ml-0 rounded-full ring-2 ring-surface">
                <Avatar name={p.fullname || p.username} size="sm" label={p.fullname || p.username} />
              </li>
            ))}
          </ul>
          {preview.more > 0 ? <span className="text-sm font-bold leading-5 text-secondary">+{preview.more}</span> : null}
          {isOwner ? (
            <Button variant="text" onClick={onManageMembers}>
              Manage
            </Button>
          ) : null}
        </div>
      ) : null}
      {onOpenChat ? (
        <Button variant="secondary" className="self-start" onClick={onOpenChat}>
          Open chat
          <UnreadBadge count={unread} />
        </Button>
      ) : null}
    </aside>
  );
}
