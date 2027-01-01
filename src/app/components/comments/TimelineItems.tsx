"use client";
import * as React from "react";
import { ChevronDown, Link2, MoreHorizontal, Pencil, Trash2 } from "lucide-react";
import { Popover, PopoverContent, PopoverTrigger } from "@/app/components/shadcn/popover";
import { Button } from "@/app/components/ui/button";
import { Avatar } from "@/app/components/ui/display";
import { Menu, MenuItem } from "@/app/components/ui/menu";
import type { CommentPerson, TaskComment } from "@/app/contracts/responses";
import type { UnsentComment } from "@/lib/commentOutbox";
import { COMMENT_COPY, activityTime, changesText, dayOnlyText, mentionedIds, type Words } from "@/lib/comments";
import { cn } from "@/lib/utils";
import { clockTime, lastWorkedLabel } from "@/lib/whenLabel";
import { CommentFiles } from "@/app/components/files/CommentFiles";
import { CommentText } from "./CommentText";
import { MentionBox } from "./MentionBox";

const RING = "focus-visible:[outline-style:solid] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus-ring";
/** Space for the rail and the avatars on it. */
const INSET = "pl-10";

export function DayLine({ label }: { label: string }) {
  return <p className={cn(INSET, "pt-1 text-xs font-bold leading-4 text-secondary")}>{label}</p>;
}

/** "2 NEW" with a heavy line: everything under it is new. */
export function NewLine({ count }: { count: number }) {
  return (
    <div data-new-line="" role="separator" aria-label={`${count} new`} className="relative z-[1] flex items-center gap-2 bg-surface-raised">
      <span aria-hidden="true" className="h-0.5 flex-1 [background:var(--text-primary)]" />
      <span aria-hidden="true" className="text-xs font-extrabold leading-4 tracking-[.04em]">{`${count} NEW`}</span>
      <span aria-hidden="true" className="h-0.5 flex-1 [background:var(--text-primary)]" />
    </div>
  );
}

const Dot = () => <span aria-hidden="true" className="absolute left-[9px] top-1 size-2.5 rounded-full border-2 border-border-strong bg-surface-raised" />;

export function ActivityLine({ words, at, now }: { words: readonly Words[]; at: string | Date; now: Date }) {
  return (
    <div className={cn("relative", INSET)}>
      <Dot />
      <p className="text-xs leading-[18px] text-secondary [overflow-wrap:anywhere]">
        {words.map((w, i) => (w.strong ? <b key={i} className="font-bold">{w.text}</b> : <React.Fragment key={i}>{w.text}</React.Fragment>))}
        {" · "}
        <time dateTime={new Date(at).toISOString()} title={lastWorkedLabel(at, now)}>
          {activityTime(at, now)}
        </time>
      </p>
    </div>
  );
}

export function ChangesButton({ count, expanded, onToggle }: { count: number; expanded: boolean; onToggle: () => void }) {
  return (
    <div className={cn("relative", INSET)}>
      <Dot />
      <button
        type="button"
        aria-expanded={expanded}
        onClick={onToggle}
        className={cn("relative inline-flex items-center gap-1 rounded-control text-xs leading-[18px] text-secondary underline-offset-2 before:absolute before:-inset-x-2 before:-inset-y-[13px] before:content-[''] hover:text-primary hover:underline", RING)}
      >
        {changesText(count)}
        <ChevronDown aria-hidden="true" strokeWidth={2} className={cn("size-3.5 transition-transform duration-fast motion-reduce:transition-none", expanded && "rotate-180")} />
      </button>
    </div>
  );
}

/** The card of a comment, with its avatar on the rail. */
function Shell({ name, mine, dashed, flash, children, ...rest }: React.HTMLAttributes<HTMLElement> & { name: string; mine: boolean; dashed?: boolean; flash?: Flash }) {
  return (
    <article {...rest} tabIndex={-1} className={cn("relative scroll-my-4 outline-none", INSET)}>
      <Avatar name={name} size="sm" className="absolute left-0 top-1 ring-2 ring-surface-raised" />
      <div
        className={cn(
          "rounded-control border bg-surface-raised px-3 pb-2.5 pt-1 transition-colors duration-slow motion-reduce:transition-none",
          dashed ? "border-dashed border-border-strong" : mine ? "[border:1.5px_solid_var(--text-primary)]" : "border-border-strong",
          flash && "bg-accent-subtle",
          flash === "strong" && "[outline-style:solid] outline-2 outline-offset-2 outline-focus-ring"
        )}
      >
        {children}
      </div>
    </article>
  );
}

/** Opened from a link or a notification: outlined for a moment, then only tinted. */
export type Flash = "strong" | "soft" | null;

export interface CommentCardProps {
  comment: TaskComment;
  me: string;
  people: readonly CommentPerson[];
  projectTitle: string | null;
  occurrence: string | null;
  flash: Flash;
  now: Date;
  /** I may delete anyone's on a project of mine. */
  canDelete: boolean;
  /** Said on notes from before the project had anyone else. */
  showPrivate: boolean;
  editing: boolean;
  onEdit: (on: boolean) => void;
  onSave: (body: string, mentions: string[]) => Promise<void>;
  onDelete: () => void;
  onCopy: () => void;
}

export function CommentCard(p: CommentCardProps) {
  const { comment: c, me } = p;
  const mine = c.user_id === me;
  const name = mine ? "You" : c.username;
  const time = clockTime(c.created_at);
  return (
    <Shell name={c.username} mine={mine} flash={p.flash} data-comment-id={c.id} aria-label={`${name}, ${lastWorkedLabel(c.created_at, p.now)}${c.unread ? ", new" : ""}`}>
      <div className="flex min-h-9 items-center gap-1.5 text-xs leading-4 text-secondary">
        <b className="min-w-0 truncate text-sm font-bold leading-5 text-primary">{name}</b>
        <time dateTime={new Date(c.created_at).toISOString()} title={lastWorkedLabel(c.created_at, p.now)} className="shrink-0">
          {time}
        </time>
        {c.edited_at ? <Edited comment={c} me={me} now={p.now} /> : null}
        {c.unread ? <span className="shrink-0 font-extrabold tracking-[.04em] text-primary">NEW</span> : null}
        <span className="flex-1" />
        <Menu
          trigger={
            <Button variant="ghost" size="icon" aria-label={`Options for ${mine ? "your" : `${c.username}'s`} comment`} className="-my-1 -mr-2.5 text-secondary">
              <MoreHorizontal aria-hidden="true" strokeWidth={2} />
            </Button>
          }
        >
          {mine ? (
            <MenuItem icon={<Pencil strokeWidth={2} />} onSelect={() => p.onEdit(true)}>
              Edit
            </MenuItem>
          ) : null}
          <MenuItem icon={<Link2 strokeWidth={2} />} onSelect={p.onCopy}>
            Copy link
          </MenuItem>
          {p.canDelete ? (
            <MenuItem destructive icon={<Trash2 strokeWidth={2} />} onSelect={p.onDelete}>
              Delete
            </MenuItem>
          ) : null}
        </Menu>
      </div>
      {p.editing ? <EditBox {...p} /> : c.body ? <CommentText body={c.body} mentions={c.mentions} me={me} /> : null}
      <CommentFiles files={c.files} />
      {c.day_only || (p.showPrivate && c.private) ? (
        <p className="pt-1 text-xs leading-4 text-secondary">
          {[c.day_only ? dayOnlyText(p.occurrence) : null, p.showPrivate && c.private ? COMMENT_COPY.private : null].filter(Boolean).join(" · ")}
        </p>
      ) : null}
    </Shell>
  );
}

/** "· edited": what it said before, in a small pop-up. */
function Edited({ comment: c, me, now }: { comment: TaskComment; me: string; now: Date }) {
  return (
    <Popover>
      <PopoverTrigger asChild>
        <button
          type="button"
          aria-label="Edited. Show what it said before"
          className={cn("relative shrink-0 rounded-sm before:absolute before:-inset-x-1 before:-inset-y-[14px] before:content-[''] hover:text-primary hover:underline", RING)}
        >
          {COMMENT_COPY.editedNow}
        </button>
      </PopoverTrigger>
      <PopoverContent align="start" className="w-[280px] rounded-card border-border bg-surface-raised p-3 text-primary shadow-raised">
        <p className="pb-1 text-xs leading-4 text-secondary">{`${COMMENT_COPY.before} · ${lastWorkedLabel(c.edited_at!, now)}`}</p>
        <div className="max-h-[220px] overflow-y-auto">
          <CommentText body={c.previous_body ?? ""} mentions={c.mentions} me={me} />
        </div>
      </PopoverContent>
    </Popover>
  );
}

function EditBox({ comment: c, me, people, projectTitle, onEdit, onSave }: CommentCardProps) {
  const [text, setText] = React.useState(c.body);
  const [busy, setBusy] = React.useState(false);
  const ref = React.useRef<HTMLTextAreaElement>(null);
  React.useEffect(() => {
    const el = ref.current;
    el?.focus();
    el?.setSelectionRange(el.value.length, el.value.length);
  }, []);
  const others = people.filter((p) => p.user_id !== me);
  const body = text.trim();
  const save = async () => {
    if (!body || busy) return;
    if (body === c.body) return onEdit(false);
    setBusy(true);
    try {
      await onSave(body, mentionedIds(body, others));
      onEdit(false);
    } catch {
      setBusy(false); // the words stay in the box; the panel says why
    }
  };
  return (
    <div className="flex flex-col gap-2">
      <MentionBox
        ref={ref}
        label="Edit your comment"
        value={text}
        onChange={setText}
        onSubmit={() => void save()}
        people={others}
        projectTitle={projectTitle}
        onEscape={() => onEdit(false)}
        className="rounded-control border border-border-strong focus-within:[outline-style:solid] focus-within:outline-2 focus-within:outline-focus-ring"
      />
      <div className="flex justify-end gap-1">
        <Button variant="ghost" size="sm" onClick={() => onEdit(false)}>
          Cancel
        </Button>
        <Button size="sm" disabled={!body || busy} aria-busy={busy || undefined} onClick={() => void save()}>
          Save
        </Button>
      </div>
    </div>
  );
}

/** On its way, or not sent: dashed, with what to do about it. */
export function UnsentCard({ item, people, myName, me, onRetry, onEdit, onDrop }: { item: UnsentComment; people: readonly CommentPerson[]; myName: string; me: string; onRetry: () => void; onEdit: () => void; onDrop: () => void }) {
  const failed = item.state === "failed";
  return (
    <Shell name={myName} mine dashed={failed} aria-label={`You, ${failed ? COMMENT_COPY.notSent : COMMENT_COPY.sending}`}>
      <div className="flex min-h-9 items-center gap-1.5 text-xs leading-4 text-secondary">
        <b className="text-sm font-bold leading-5 text-primary">You</b>
        <span className={cn(failed && "font-bold text-primary")}>{failed ? COMMENT_COPY.notSent : COMMENT_COPY.sending}</span>
      </div>
      {item.body ? <CommentText body={item.body} mentions={people.filter((p) => item.mentions.includes(p.user_id))} me={me} /> : null}
      <CommentFiles files={item.files ?? []} />
      {failed ? (
        <div className="flex flex-wrap gap-1 pt-1.5">
          <Button variant="secondary" size="sm" onClick={onRetry}>
            {COMMENT_COPY.tryAgain}
          </Button>
          <Button variant="ghost" size="sm" onClick={onEdit}>
            Edit
          </Button>
          <Button variant="ghost" size="sm" onClick={onDrop}>
            Delete
          </Button>
        </div>
      ) : null}
    </Shell>
  );
}
