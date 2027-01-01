"use client";
import { useContext, useEffect, useId, useLayoutEffect, useMemo, useRef, useState, useSyncExternalStore, type Ref } from "react";
import dynamic from "next/dynamic";
import { ChevronDown, Ellipsis, ListPlus, TriangleAlert } from "lucide-react";
import { sendDescriptionEditing } from "@/app/api/taskRequests";
import { Button } from "@/app/components/ui/button";
import { Menu, MenuItem } from "@/app/components/ui/menu";
import { LIMITS } from "@/app/contracts/common";
import { useWarm } from "@/hooks/useWarm";
import { EDITING_AGAIN_MS, editorOf, onEditorChange } from "@/lib/descriptionPresence";
import { checklistAt, parseRich, richSummary } from "@/lib/richText";
import { cn } from "@/lib/utils";
import { FilesContext } from "./filesSlot";
import { RichReader, pointIn } from "./RichReader";
import { useDescription, type DescriptionHandle, type DescriptionSource } from "./useDescription";

const loadEditor = () => import("./RichEditor");
const RichEditor = dynamic(loadEditor, { ssr: false, loading: () => <div className="h-[134px] rounded-field border-2 border-focus-ring bg-surface-raised" /> });
const Conflict = dynamic(() => import("./Conflict"), { ssr: false });

/** The ids of the files a text names. */
const namedIn = (text: string) => (text.match(/\]\(file:[0-9a-f-]{36}/gi) ?? []).join();

/** A line of body text (14 px at 1.55). */
const LINE = 21.7;

export interface DescriptionFieldProps {
  /** The saved text; or, in a form that saves as a whole (no `source`), the form's value. */
  text: string;
  source?: DescriptionSource | null;
  onChange?: (text: string) => void;
  ref?: Ref<DescriptionHandle>;
  label: string;
  /** What the button says while there is no text. */
  empty: string;
  placeholder: string;
  /** Lines shown before "Show more"; nothing folds under one line more. */
  fold: number;
  canEdit?: boolean;
  /** The name over it; without it the field has only its Edit button. */
  heading?: React.ReactNode;
  error?: string;
  /** The task whose project's people see who is writing. */
  presenceOf?: string | null;
}

/** FEAT-30 (direction B): a description is read first; a click on its text starts the edit at that place. */
export function DescriptionField({ text, source = null, onChange, ref, label, empty, placeholder, fold, canEdit = true, heading, error, presenceOf = null }: DescriptionFieldProps) {
  const slot = useContext(FilesContext);
  const files = slot === "unsaved" ? null : slot;
  const d = useDescription({ text, source, onChange, ref, attach: files?.attach });
  const { shown, editing, conflict } = d;
  const box = useRef<HTMLDivElement>(null);
  const editButton = useRef<HTMLButtonElement>(null);
  const noteId = useId();
  const on = editing !== null;
  /** What is written, as often as the files in it change: one whose line was deleted is under the text again. */
  const [written, setWritten] = useState("");
  const onText = (t: string) => {
    d.type(t);
    if (files) setWritten((w) => (namedIn(w) === namedIn(t) ? w : t));
  };
  const onEditing = files?.onEditing;
  useEffect(() => onEditing?.(on), [on, onEditing]);
  useWarm(loadEditor, canEdit);

  // A click anywhere else ends the edit. On `click`, not on press: what was pressed is still in its place then.
  const { done } = d;
  useEffect(() => {
    if (!on) return;
    let inside = false;
    const ours = (t: EventTarget | null) => t instanceof Element && (box.current?.contains(t) || t.closest("[data-rich-pop], [data-toast-region]") !== null);
    const down = (e: PointerEvent) => void (inside = ours(e.target));
    const click = (e: MouseEvent) => {
      // A drag that began in the text, and a control that is gone already, are not "elsewhere".
      if (!inside && !ours(e.target) && (e.target as Element).isConnected) void done();
    };
    document.addEventListener("pointerdown", down, true);
    document.addEventListener("click", click, true);
    return () => {
      document.removeEventListener("pointerdown", down, true);
      document.removeEventListener("click", click, true);
    };
  }, [on, done]);

  // The focus goes back to the field when its editor closes under it.
  const wasOn = useRef(false);
  useEffect(() => {
    if (wasOn.current && !on && (document.activeElement === document.body || !document.activeElement?.isConnected)) editButton.current?.focus();
    wasOn.current = on;
  }, [on]);

  // The others on the project hear that I am writing.
  useEffect(() => {
    if (!on || !presenceOf) return;
    const say = (editingNow: boolean) => void sendDescriptionEditing(presenceOf, editingNow);
    say(true);
    const t = setInterval(() => say(true), EDITING_AGAIN_MS);
    return () => {
      clearInterval(t);
      say(false);
    };
  }, [on, presenceOf]);
  const other = useSyncExternalStore(
    onEditorChange,
    () => (presenceOf ? editorOf(presenceOf) : null),
    () => null
  );

  const rest = files?.after("");
  const blocks = useMemo(() => parseRich(shown), [shown]);
  const summary = richSummary(blocks);
  const checks = blocks.filter((b) => b.type === "li" && b.kind === "check");

  return (
    <div ref={box} role="group" aria-label={`${label}${summary && !on ? `, ${summary}` : ""}`} className="flex min-w-0 flex-col gap-1.5" {...(on ? { "data-holds-escape": "" } : {})}>
      {heading || on || (canEdit && shown) || files?.header ? (
        <div className="flex min-h-7 items-center gap-2">
          {heading ? <div className="min-w-0 flex-1">{heading}</div> : <span className="flex-1" />}
          {files?.header}
          {on ? (
            <span className="flex shrink-0 items-center gap-1.5 text-[13px] leading-5 text-secondary">
              <span aria-live="polite">{d.drafted ? "Draft saved · " : ""}</span>
              <span aria-hidden="true" className="max-sm:hidden">
                Esc or
              </span>
              <Button variant="secondary" size="sm" className="min-h-7 !px-2.5 text-[13px]" onClick={() => void done()}>
                Done
              </Button>
            </span>
          ) : canEdit && shown ? (
            <span className="flex shrink-0 items-center gap-1">
              {source?.subtasks && checks.length ? <ChecklistMenu text={shown} toSubtasks={d.toSubtasks} /> : null}
              <Button ref={editButton} variant="text" size="sm" className="min-h-7 !px-1 text-[13px]" aria-label={`Edit ${label.toLowerCase()}`} onClick={() => d.edit()}>
                Edit
              </Button>
            </span>
          ) : null}
        </div>
      ) : null}

      {files?.top}
      {conflict ? (
        <Conflict by={conflict.by} mine={d.written} theirs={conflict.theirs} onKeep={() => void d.keepMine()} onTake={d.takeTheirs} />
      ) : null}
      {d.failed ? (
        <div role="alert" className="flex flex-wrap items-center gap-x-2 text-sm leading-5 text-error">
          <TriangleAlert aria-hidden="true" strokeWidth={2} className="size-4 shrink-0" />
          <span>Couldn&apos;t save. Your text is kept on this device.</span>
          <Button variant="text" size="sm" className="text-sm" onClick={() => void done()}>
            Try again
          </Button>
        </div>
      ) : null}
      {d.draft && !on ? (
        <div role="status" className="flex flex-wrap items-center gap-x-3 rounded-field border border-border bg-surface-sunken px-3 text-sm leading-5">
          <span>You have changes here that weren&apos;t saved.</span>
          <Button variant="text" size="sm" className="text-sm" onClick={d.restoreDraft}>
            Go on writing
          </Button>
          <Button variant="text" size="sm" className="text-sm !text-secondary" onClick={d.dropDraft}>
            Discard
          </Button>
        </div>
      ) : null}
      {other ? (
        <p role="status" className="flex items-center gap-1.5 text-[13px] leading-5 text-secondary">
          <span aria-hidden="true" className="size-2 rounded-full bg-success" />
          {other} is editing{canEdit ? " · you can still edit" : ""}
        </p>
      ) : null}

      {editing ? (
        <>
        <RichEditor
          key={editing.key}
          text={editing.text}
          caret={editing.caret}
          label={label}
          placeholder={placeholder}
          max={LIMITS.descriptionMax}
          describedBy={error ? noteId : undefined}
          onText={onText}
          onDone={() => void done()}
          onSubtasks={source?.subtasks ? (t, lines) => void d.toSubtasks(t, lines) : undefined}
        />
        {files?.after(written || editing.text)}
        </>
      ) : shown ? (
        <Folded lines={fold}>
          {/* eslint-disable-next-line jsx-a11y/click-events-have-key-events, jsx-a11y/no-static-element-interactions -- the Edit button is the keyboard's way in */}
          <div
            className={canEdit ? "cursor-text" : undefined}
            onClick={(e) => {
              const at = e.target as Element;
              // A menu or a dialog of a file's block is drawn elsewhere, and its clicks still come by here.
              if (!canEdit || !e.currentTarget.contains(at) || at.closest("a, label, input, button, [data-file-block]") || window.getSelection()?.toString()) return;
              d.edit(pointIn(e.currentTarget, e.clientX, e.clientY));
            }}
          >
            <RichReader text={shown} onCheck={canEdit ? (line, checked) => void d.check(line, checked) : undefined} />
          </div>
          {files?.after(shown)}
        </Folded>
      ) : null}
      {editing || shown ? null : canEdit ? (
        <button
          ref={editButton}
          type="button"
          onClick={() => d.edit()}
          className="min-h-11 rounded-field border border-dashed border-border-strong px-3 py-2 text-left text-sm leading-5 text-secondary hover:bg-surface-sunken hover:text-primary focus-visible:[outline-style:solid] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus-ring"
        >
          {empty}
        </button>
      ) : null}
      {editing || shown || !rest ? null : <Folded lines={fold}>{rest}</Folded>}
      {files?.foot}
      {error ? (
        <p id={noteId} className="text-sm leading-5 text-error">
          {error}
        </p>
      ) : null}
    </div>
  );
}

/** Each checklist of the text as subtasks, by its first line. */
function ChecklistMenu({ text, toSubtasks }: { text: string; toSubtasks: (text: string, lines: number[]) => Promise<void> }) {
  const blocks = parseRich(text);
  const lists: number[][] = [];
  for (const b of blocks)
    if (b.type === "li" && b.kind === "check" && !lists.some((l) => l.includes(b.line!))) lists.push(checklistAt(blocks, b.line!).map((c) => c.line!));
  const all = lists.flat();
  return (
    <Menu
      trigger={
        <Button variant="ghost" size="icon" aria-label="Checklist options" className="!size-9 text-secondary">
          <Ellipsis aria-hidden="true" strokeWidth={2} />
        </Button>
      }
    >
      {lists.length > 1
        ? lists.map((lines, i) => (
            <MenuItem key={lines[0]} icon={<ListPlus strokeWidth={2} />} onSelect={() => void toSubtasks(text, lines)}>
              Turn checklist {i + 1} into subtasks
            </MenuItem>
          ))
        : null}
      <MenuItem icon={<ListPlus strokeWidth={2} />} onSelect={() => void toSubtasks(text, all)}>
        {lists.length > 1 ? "Turn all into subtasks" : `Turn ${all.length} ${all.length === 1 ? "line" : "lines"} into subtasks`}
      </MenuItem>
    </Menu>
  );
}

/** With files the fold is as high as a small picture. */
const FILES_FOLD = 160;
const many = (n: number, one: string) => (n ? [`${n} ${n === 1 ? one : `${one}s`}`] : []);

/** Long text folds after `lines`; once opened it stays open. */
function Folded({ lines, children }: { lines: number; children: React.ReactNode }) {
  const inner = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  const [height, setHeight] = useState(0);
  /** The files: where each one ends, how high it is, and if it is a picture. */
  const [blocks, setBlocks] = useState<readonly { end: number; high: number; image: boolean }[]>([]);
  useLayoutEffect(() => {
    const el = inner.current!;
    const read = () => {
      setHeight(el.scrollHeight);
      const top = el.getBoundingClientRect().top;
      const found = [...el.querySelectorAll<HTMLElement>("[data-file-block]")].map((b) => {
        const r = b.getBoundingClientRect();
        return { end: r.bottom - top, high: r.height, image: b.querySelector("figure") !== null };
      });
      setBlocks((old) => (old.length || found.length ? found : old));
    };
    read();
    const watch = new ResizeObserver(read);
    watch.observe(el);
    return () => watch.disconnect();
  }, []);
  const max = blocks.length ? FILES_FOLD : Math.round(lines * LINE + 22);
  const long = height > max + LINE;
  const folded = long && !open;
  const under = blocks.filter((b) => b.end > max + 4);
  const hidden = Math.round((height - max - under.reduce((n, b) => n + Math.min(b.high, b.end - max), 0)) / LINE);
  const more = blocks.length
    ? [...many(under.filter((b) => b.image).length, "image"), ...many(under.filter((b) => !b.image).length, "file"), ...many(Math.max(0, hidden), "line")].join(", ")
    : `${Math.max(1, Math.round((height - max) / LINE))} more lines`;
  return (
    <div>
      {/* Tab reaches a link in the hidden part: then there is no hidden part. */}
      <div
        style={folded ? { maxHeight: max } : undefined}
        className={cn(folded && "overflow-hidden [mask-image:linear-gradient(to_bottom,black_calc(100%-32px),transparent)]")}
        onFocus={(e) => {
          const box = e.currentTarget;
          if (folded && e.target.getBoundingClientRect().bottom > box.getBoundingClientRect().top + max - 8) {
            box.scrollTop = 0;
            setOpen(true);
          }
        }}
      >
        <div ref={inner}>{children}</div>
      </div>
      {long ? (
        <Button variant="text" size="sm" aria-expanded={open} className="text-[13px]" onClick={() => setOpen((o) => !o)}>
          {open ? "Show less" : more ? `Show more · ${more}` : "Show more"}
          <ChevronDown aria-hidden="true" strokeWidth={2} className={cn("!size-4", open && "rotate-180")} />
        </Button>
      ) : null}
    </div>
  );
}
