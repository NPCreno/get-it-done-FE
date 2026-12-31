"use client";
import { useEffect, useRef, useState } from "react";
import { TITLE_MAX, duePreview, parseQuickAdd, titleProblem, type Parsed } from "@/lib/quickAdd";
import { TABLE_COPY } from "@/lib/tableView";
import { cn } from "@/lib/utils";

const INPUT = "h-full min-w-0 flex-1 bg-transparent p-0 text-base leading-5 text-primary outline-none md:text-[13px]";

export type Leave = "down" | "right" | "left" | "stay" | "none";

/**
 * A title typed in place. Enter saves and goes down, Tab saves and goes on, Esc puts the old one back, and leaving the
 * cell saves. `initial` is what was typed to open it.
 */
export function TitleInput({
  value,
  initial,
  onSave,
  onCancel,
  onProblem,
  onPasteLines,
}: {
  value: string;
  initial?: string;
  /** `null`: nothing changed. */
  onSave: (title: string | null, leave: Leave) => void;
  onCancel: () => void;
  onProblem: (message: string) => void;
  onPasteLines: (text: string) => boolean;
}) {
  const [text, setText] = useState(initial ?? value);
  const field = useRef<HTMLInputElement>(null);
  const over = useRef(false);
  useEffect(() => {
    const el = field.current;
    el?.focus({ preventScroll: true });
    el?.setSelectionRange(el.value.length, el.value.length);
  }, [initial]);
  const save = (leave: Leave) => {
    if (over.current) return;
    const title = text.replace(/\s+/g, " ").trim();
    const problem = title === value ? null : titleProblem(title);
    if (problem) {
      onProblem(problem);
      if (leave !== "none") return;
      over.current = true;
      onCancel();
      return;
    }
    over.current = true;
    onSave(title === value ? null : title, leave);
  };
  return (
    <input
      ref={field}
      aria-label="Title"
      value={text}
      autoComplete="off"
      enterKeyHint="done"
      className={INPUT}
      onChange={(e) => setText(e.target.value)}
      onBlur={() => save("none")}
      onPaste={(e) => {
        if (onPasteLines(e.clipboardData.getData("text"))) e.preventDefault();
      }}
      onKeyDown={(e) => {
        if (e.nativeEvent.isComposing) return;
        const leave: Leave | null = e.key === "Enter" ? "down" : e.key === "Tab" ? (e.shiftKey ? "left" : "right") : null;
        if (leave) {
          e.preventDefault();
          e.stopPropagation();
          save(leave);
        } else if (e.key === "Escape") {
          e.preventDefault();
          e.stopPropagation();
          over.current = true;
          onCancel();
        }
      }}
    />
  );
}

/** "Fri, Jan 1 · High · #Home · +errand": what was read in the line, beside the box. */
function readWords(p: Parsed, now: Date): string {
  return [p.due ? duePreview(p.due, now) : null, p.priority, p.project ? `#${p.project.title}` : null, ...p.tags.map((t) => `+${t.name}`)].filter(Boolean).join(" · ");
}

/** The last row's box. It reads dates, priorities and tags like quick add, and stays open for the next task. */
export function AddInput({
  now,
  tags,
  projects,
  initial = "",
  className,
  onAdd,
  onLeave,
  onPasteLines,
}: {
  now: Date;
  tags: readonly { name: string }[];
  /** The projects "#" can name; left out inside one project. */
  projects?: readonly { project_id: string; title: string }[];
  initial?: string;
  className?: string;
  onAdd: (p: Parsed) => Promise<boolean>;
  onLeave: (toCell: boolean) => void;
  onPasteLines: (text: string) => boolean;
}) {
  const [text, setText] = useState(initial);
  const busy = useRef(false);
  const field = useRef<HTMLInputElement>(null);
  useEffect(() => {
    field.current?.focus({ preventScroll: true });
    field.current?.setSelectionRange(999, 999);
  }, []);
  const parsed = parseQuickAdd(text, { now, tags, projects });
  const words = text ? readWords(parsed, now) : "";
  const add = async () => {
    const sent = text;
    if (!sent.trim() || busy.current) return;
    busy.current = true;
    const ok = await onAdd(parsed);
    busy.current = false;
    if (ok) setText((t) => (t === sent ? "" : t));
  };
  return (
    <span className={cn("flex h-full min-w-0 flex-1 items-center gap-2", className)}>
      <input
        ref={field}
        aria-label="New task"
        aria-describedby="table-add-read"
        placeholder={TABLE_COPY.addHint}
        value={text}
        maxLength={TITLE_MAX * 3}
        autoComplete="off"
        enterKeyHint="done"
        className={cn(INPUT, "placeholder:text-secondary")}
        onChange={(e) => setText(e.target.value)}
        onBlur={() => {
          if (!busy.current && !text.trim()) onLeave(false);
        }}
        onPaste={(e) => {
          if (onPasteLines(e.clipboardData.getData("text"))) e.preventDefault();
        }}
        onKeyDown={(e) => {
          if (e.nativeEvent.isComposing) return;
          if (e.key === "Enter") {
            e.preventDefault();
            e.stopPropagation();
            void add();
          } else if (e.key === "Escape" || (e.key === "ArrowUp" && !text)) {
            e.preventDefault();
            e.stopPropagation();
            onLeave(true);
          }
        }}
      />
      <span id="table-add-read" className={cn("max-w-[50%] shrink-0 truncate text-xs text-secondary", !words && "sr-only")}>
        {words}
      </span>
    </span>
  );
}
