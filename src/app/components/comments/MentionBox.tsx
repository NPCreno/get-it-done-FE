"use client";
import * as React from "react";
import { Avatar } from "@/app/components/ui/display";
import { COMMENT_MAX } from "@/app/contracts/enums";
import type { CommentPerson } from "@/app/contracts/responses";
import { COMMENT_COUNT_FROM, backspaceMention, insertMention, matchPeople, mentionQuery, roleText } from "@/lib/comments";
import { cn } from "@/lib/utils";

export interface MentionBoxProps {
  label: string;
  placeholder?: string;
  value: string;
  onChange: (text: string) => void;
  /** Enter (on a phone's keyboard Enter is a new line). */
  onSubmit: () => void;
  /** Who "@" offers; nobody on a task of my own. */
  people: readonly CommentPerson[];
  projectTitle: string | null;
  /** ↑ in an empty box. */
  onEditLast?: () => void;
  onEscape: () => void;
  describedBy?: string;
  maxLines?: number;
  className?: string;
}

const LINE = 22;

/** A box that grows with its text and offers the project's people after "@". */
export const MentionBox = React.forwardRef<HTMLTextAreaElement, MentionBoxProps>(function MentionBox(
  { label, placeholder, value, onChange, onSubmit, people, projectTitle, onEditLast, onEscape, describedBy, maxLines = 8, className },
  outer
) {
  const ref = React.useRef<HTMLTextAreaElement>(null);
  React.useImperativeHandle(outer, () => ref.current!, []);
  const listId = React.useId();
  const [caret, setCaret] = React.useState(0);
  const [at, setAt] = React.useState(0);
  /** Closed with Esc, until another "@" is typed. */
  const [closedAt, setClosedAt] = React.useState<number | null>(null);
  const place = React.useRef<number | null>(null);

  const query = people.length ? mentionQuery(value, caret) : null;
  const found = query && query.start !== closedAt ? matchPeople(people, query.q) : [];
  const open = found.length > 0;
  const index = Math.min(at, found.length - 1);

  React.useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.min(el.scrollHeight, maxLines * LINE + 20)}px`;
    if (place.current !== null) {
      el.setSelectionRange(place.current, place.current);
      place.current = null;
    }
  }, [value, maxLines]);

  const put = (next: { text: string; caret: number }) => {
    place.current = next.caret;
    setCaret(next.caret);
    onChange(next.text.slice(0, COMMENT_MAX));
  };
  const pick = (p: CommentPerson) => {
    if (query) put(insertMention(value, caret, query.start, p.username));
    setAt(0);
    ref.current?.focus();
  };

  const onKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.nativeEvent.isComposing) return;
    const handled = () => {
      e.preventDefault();
      e.stopPropagation();
    };
    if (open) {
      if (e.key === "ArrowDown" || e.key === "ArrowUp") {
        handled();
        return setAt((index + (e.key === "ArrowDown" ? 1 : found.length - 1)) % found.length);
      }
      if (e.key === "Enter" || e.key === "Tab") {
        handled();
        return pick(found[index]);
      }
      if (e.key === "Escape") {
        handled();
        return setClosedAt(query!.start);
      }
    }
    if (e.key === "Escape") {
      handled();
      return onEscape();
    }
    if (e.key === "Enter" && !e.shiftKey && !e.altKey && !window.matchMedia("(pointer: coarse)").matches) {
      handled();
      return onSubmit();
    }
    if (e.key === "ArrowUp" && value === "" && onEditLast) {
      handled();
      return onEditLast();
    }
    const el = e.currentTarget;
    if (e.key === "Backspace" && !e.ctrlKey && !e.metaKey && !e.altKey && el.selectionStart === el.selectionEnd) {
      const next = backspaceMention(value, el.selectionStart, people);
      if (next) {
        handled();
        put(next);
      }
    }
  };

  return (
    <div className={cn("relative min-w-0", className)}>
      {open ? (
        <div className="absolute inset-x-0 bottom-full z-10 mb-1.5 overflow-hidden rounded-control border border-border-strong bg-surface-raised shadow-raised">
          <ul id={listId} role="listbox" aria-label="People to mention" className="max-h-[220px] overflow-y-auto p-1">
            {found.map((p, i) => (
              // eslint-disable-next-line jsx-a11y/click-events-have-key-events -- the keys are on the box, which keeps the focus
              <li
                key={p.user_id}
                id={`${listId}-${i}`}
                role="option"
                aria-selected={i === index}
                onPointerDown={(e) => e.preventDefault()}
                onClick={() => pick(p)}
                onPointerMove={() => setAt(i)}
                className={cn("flex min-h-11 cursor-pointer items-center gap-2.5 rounded-control px-2.5 text-sm leading-5", i === index && "bg-surface-sunken")}
              >
                <Avatar name={p.username} size="sm" />
                <span className="min-w-0 flex-1 truncate font-bold">{p.username}</span>
                <span className="text-xs text-secondary">{roleText(p.role)}</span>
              </li>
            ))}
          </ul>
          <p className="border-t border-border px-3.5 py-1.5 text-xs leading-4 text-secondary">{`Only people in ${projectTitle ?? "this project"}`}</p>
        </div>
      ) : null}
      <textarea
        ref={ref}
        rows={1}
        // eslint-disable-next-line jsx-a11y/role-has-required-aria-props -- aria-controls is set while the list is open
        role={people.length ? "combobox" : undefined}
        aria-expanded={people.length ? open : undefined}
        aria-controls={open ? listId : undefined}
        aria-autocomplete={people.length ? "list" : undefined}
        aria-activedescendant={open ? `${listId}-${index}` : undefined}
        aria-label={label}
        aria-describedby={describedBy}
        placeholder={placeholder}
        value={value}
        maxLength={COMMENT_MAX}
        onChange={(e) => {
          setCaret(e.target.selectionStart);
          setAt(0);
          if (closedAt !== null && mentionQuery(e.target.value, e.target.selectionStart)?.start !== closedAt) setClosedAt(null);
          onChange(e.target.value);
        }}
        onSelect={(e) => setCaret(e.currentTarget.selectionStart)}
        onKeyDown={onKeyDown}
        className="block w-full resize-none bg-transparent px-3 py-2.5 text-base leading-[22px] text-primary outline-none placeholder:text-secondary md:text-sm md:leading-[22px]"
      />
      {value.length >= COMMENT_COUNT_FROM ? (
        <p aria-live="polite" className="px-3 pb-1 text-right text-xs leading-4 tabular-nums text-secondary">
          {`${value.length.toLocaleString("en-US")} of ${COMMENT_MAX.toLocaleString("en-US")}`}
        </p>
      ) : null}
    </div>
  );
});
