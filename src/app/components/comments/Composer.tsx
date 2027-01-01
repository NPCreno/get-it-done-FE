"use client";
import * as React from "react";
import { ChevronDown, Paperclip } from "lucide-react";
import { Button } from "@/app/components/ui/button";
import { Menu, MenuItem } from "@/app/components/ui/menu";
import type { CommentScope } from "@/app/contracts/enums";
import type { TaskTimeline } from "@/app/contracts/responses";
import { readDraft, writeDraft } from "@/lib/commentOutbox";
import { COMMENT_COPY, mentionedIds, othersOf } from "@/lib/comments";
import { repeatDayLabel } from "@/lib/repeatText";
import { cn } from "@/lib/utils";
import { MentionBox } from "./MentionBox";

export interface NewComment {
  body: string;
  mentions: string[];
  scope?: CommentScope;
}

/** The box at the bottom of the panel. What is typed stays on this device until it is sent. */
export const Composer = React.forwardRef<
  HTMLTextAreaElement,
  {
    task: TaskTimeline["task"];
    me: string;
    phone: boolean;
    onSend: (c: NewComment) => void;
    onEditLast: () => void;
    onEscape: () => void;
    /** A comment that wasn't sent, put back in the box to change. */
    refill: { text: string; n: number } | null;
  }
>(function Composer({ task, me, phone, onSend, onEditLast, onEscape, refill }, ref) {
  const [text, setText] = React.useState(() => readDraft(me, task.task_id));
  const [scope, setScope] = React.useState<CommentScope>("series");
  const hintId = React.useId();
  const people = othersOf(task.people, me);
  const personal = people.length === 0;

  const change = (t: string) => {
    setText(t);
    writeDraft(me, task.task_id, t);
  };
  const [filled, setFilled] = React.useState(0);
  if (refill && refill.n !== filled) {
    setFilled(refill.n);
    change(refill.text);
  }

  const body = text.trim();
  const send = () => {
    if (!body) return;
    onSend({ body, mentions: mentionedIds(body, people), ...(task.template_id ? { scope } : {}) });
    change("");
    setScope("series");
  };
  const day = task.occurrence_date ? `This day only · ${repeatDayLabel(task.occurrence_date)}` : "This day only";

  return (
    <div className="shrink-0 border-t border-border bg-surface-raised px-4 pb-[max(12px,env(safe-area-inset-bottom))] pt-3">
      <div className="rounded-control border border-border-strong bg-surface-raised focus-within:[outline-style:solid] focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-focus-ring">
        <MentionBox
          ref={ref}
          label={personal ? "Add a note" : `Comment on ${task.title}`}
          placeholder={personal ? "Add a note…" : `Comment on ${task.title}…`}
          value={text}
          onChange={change}
          onSubmit={send}
          people={people}
          projectTitle={task.project_title}
          onEditLast={onEditLast}
          onEscape={onEscape}
          describedBy={phone ? undefined : hintId}
          maxLines={phone ? 4 : 8}
        />
        <div className="flex items-center gap-1 pb-1 pl-1 pr-1">
          {/* Focusable, so its "coming soon" can be read. */}
          <Button variant="ghost" size="icon" aria-disabled="true" aria-label={`Attach a file. ${COMMENT_COPY.filesSoon}`} title={COMMENT_COPY.filesSoon} className="cursor-default opacity-45">
            <Paperclip aria-hidden="true" strokeWidth={2} />
          </Button>
          {task.template_id ? (
            <Menu
              align="start"
              trigger={
                <button
                  type="button"
                  className="inline-flex min-h-11 min-w-0 items-center gap-1 rounded-control px-2 text-left text-xs leading-4 text-secondary hover:text-primary focus-visible:[outline-style:solid] focus-visible:outline-2 focus-visible:outline-focus-ring"
                >
                  <span className="min-w-0">
                    For: <b className="font-bold">{scope === "day" ? day : "Whole series"}</b>
                  </span>
                  <ChevronDown aria-hidden="true" strokeWidth={2} className="size-4 shrink-0" />
                </button>
              }
            >
              <MenuItem onSelect={() => setScope("series")}>Whole series</MenuItem>
              <MenuItem onSelect={() => setScope("day")}>{day}</MenuItem>
            </Menu>
          ) : null}
          <span className="flex-1" />
          <Button onClick={send} disabled={!body} className="min-h-11">
            {personal ? COMMENT_COPY.save : COMMENT_COPY.send}
          </Button>
        </div>
      </div>
      <p id={hintId} className={cn("pt-1.5 text-[11px] leading-4 text-secondary", phone && "hidden")}>
        {personal ? COMMENT_COPY.hintPersonal : COMMENT_COPY.hint}
      </p>
    </div>
  );
});
