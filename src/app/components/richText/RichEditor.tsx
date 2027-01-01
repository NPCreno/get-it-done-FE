"use client";
import { useContext, useEffect, useId, useLayoutEffect, useRef, useState, type CSSProperties, type KeyboardEvent, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { Camera, Ellipsis, FolderOpen, Image as ImageIcon, KeyboardOff, Paperclip, Plus } from "lucide-react";
import { Button } from "@/app/components/ui/button";
import { Input, fieldLabelClasses } from "@/app/components/ui/field";
import { LAYER } from "@/app/components/ui/layers";
import { useMediaQuery } from "@/hooks/useMediaQuery";
import { ACCEPT, ACCEPT_IMAGES, filesText, pastedName } from "@/lib/files";
import { pickFiles } from "@/lib/filesPanel";
import { safeHref } from "@/lib/richText";
import { cn } from "@/lib/utils";
import { BUBBLE, FORMATS, INSERT, PHONE_MORE, PHONE_ROW, keyText, type FormatId } from "./formats";
import { FilesContext, SAVE_FIRST } from "./filesSlot";
import { NO_SELECTION, createRichEditor, type FileSpot, type RichEditorCore, type RichHost, type SelectionState } from "./richEditorCore";

/** On everything that floats for the editor: a click there is not a click outside it. */
export const RICH_POP = "data-rich-pop";
/** A thumb instead of a mouse: one row of tools on the keyboard, no bubble. */
const TOUCH_QUERY = "(max-width: 639px), (hover: none) and (pointer: coarse)";
const ROW_HEIGHT = 52;
const GAP = 6;
const FOCUS = "focus-visible:[outline-style:solid] focus-visible:outline-2 focus-visible:outline-focus-ring";
const CARD = `fixed ${LAYER.popover} rounded-card border border-border bg-surface-raised text-primary shadow-raised`;

interface Props {
  /** What the edit starts with. */
  text: string;
  caret: { line: number; offset: number } | null;
  label: string;
  placeholder: string;
  max: number;
  describedBy?: string;
  onText: (text: string) => void;
  onDone: () => void;
  /** Selected checklist lines become subtasks; absent where there are none (projects, a new task). */
  onSubtasks?: (text: string, lines: number[]) => void;
}

interface At {
  top: number;
  left: number;
}
const inView = (left: number, width: number) => Math.max(8, Math.min(left, window.innerWidth - width - 8));
/** Under the anchor, or above it when there is more room there. */
function near(anchor: DOMRect, height: number): number {
  const under = anchor.bottom + GAP;
  return under + height <= window.innerHeight - 8 || anchor.top < height + GAP + 8 ? Math.max(8, Math.min(under, window.innerHeight - height - 8)) : anchor.top - height - GAP;
}
/** Pressing a tool must not take the focus (and the phone's keyboard) from the text. */
const keepFocus = { onPointerDown: (e: React.PointerEvent) => e.preventDefault(), onMouseDown: (e: React.MouseEvent) => e.preventDefault() };

export default function RichEditor({ text, caret, label, placeholder, max, describedBy, onText, onDone, onSubtasks }: Props) {
  const touch = useMediaQuery(TOUCH_QUERY);
  const root = useRef<HTMLDivElement>(null);
  const box = useRef<HTMLDivElement>(null);
  const bubble = useRef<HTMLDivElement>(null);
  const insertButton = useRef<HTMLButtonElement>(null);
  const core = useRef<RichEditorCore | null>(null);
  const [sel, setSel] = useState<SelectionState>(NO_SELECTION);
  const [focused, setFocused] = useState(true);
  const [pressing, setPressing] = useState(false);
  const [hidden, setHidden] = useState(false);
  const [insert, setInsert] = useState<{ slash: boolean; at: At } | null>(null);
  const [link, setLink] = useState<{ url: string; at: At } | null>(null);
  const [note, setNote] = useState<Note | null>(null);
  const [size, setSize] = useState(text.length);
  const [full, setFull] = useState(false);
  const [empty, setEmpty] = useState(text === "");
  const [rect, setRect] = useState<DOMRect | null>(null);
  const slot = useContext(FilesContext);
  const files = slot === "unsaved" ? null : slot;
  const [spots, setSpots] = useState<readonly FileSpot[]>([]);
  const [picked, setPicked] = useState<string | null>(null);
  const [drop, setDrop] = useState<{ top: number; count: number } | null>(null);

  const addFiles = (list: readonly File[], at: number | null) => {
    if (!list.length) return;
    if (!files) return setNote(slot ? "unsaved" : "nofiles");
    const now = new Date();
    const added = files.add(
      list.map((f) => {
        const name = pastedName(f.name, now);
        return name === f.name ? f : new File([f], name, { type: f.type });
      })
    );
    if (added.length) core.current?.insertFiles(added, at);
  };
  /** The browser's picker takes the focus: the files go where the caret was. */
  const pick = async (how: Parameters<typeof pickFiles>[0] = { accept: ACCEPT }) => {
    if (!files) return setNote(slot ? "unsaved" : "nofiles");
    core.current?.hold();
    const list = await pickFiles(how);
    if (list.length) addFiles(list, null);
    else core.current?.focus();
  };

  /** Where the selection is on the screen. */
  const selectionRect = (): DOMRect | null => {
    const s = window.getSelection();
    if (!s?.rangeCount || !root.current?.contains(s.anchorNode)) return null;
    const range = s.getRangeAt(0);
    const r = range.getBoundingClientRect();
    if (r.width || r.height) return r;
    const el = s.anchorNode instanceof Element ? s.anchorNode : s.anchorNode?.parentElement;
    return range.getClientRects()[0] ?? el?.getBoundingClientRect() ?? null;
  };

  const host: RichHost = {
    onText: (t) => {
      setSize(t.length);
      setEmpty(t === "");
      if (t.length < max) setFull(false);
      onText(t);
    },
    onSelection: (s) => {
      setSel((old) => (old.selected === s.selected && old.link === s.link && old.checks === s.checks && old.formats.size === s.formats.size && [...s.formats].every((f) => old.formats.has(f)) ? old : s));
      if (!s.selected) setHidden(false);
      // The browser's own selection follows a moment later.
      requestAnimationFrame(() => setRect(s.selected ? selectionRect() : null));
    },
    onDone,
    onLink: () => openLink(),
    onSlash: () => openInsert(true),
    onFocusBubble: () => bubble.current?.querySelector("button")?.focus(),
    onPasted: setNote,
    onLimit: () => setFull(true),
    onFiles: addFiles,
    onDropLine: (at) => setDrop(files ? at : null),
    onFileNodes: setSpots,
    onPicked: setPicked,
    onAddFile: () => void pick(),
    onOpenFile: (id) => files?.open(id),
    onRemoveFile: (id) => files?.remove(id),
    knows: (id) => files?.knows(id) ?? false,
  };
  const latest = useRef(host);
  useLayoutEffect(() => {
    latest.current = host;
  });

  const first = useRef({ text, caret, max, touch });
  useEffect(() => {
    const c = createRichEditor(root.current!, { ...first.current, host: () => latest.current });
    core.current = c;
    return () => {
      core.current = null;
      c.destroy();
    };
  }, []);
  const inEditor = files?.editor;
  useEffect(() => {
    if (!inEditor) return;
    inEditor.current = {
      insert: (list, at) => core.current?.insertFiles(list, at),
      takeOut: (id) => core.current?.takeOut(id) ?? (() => undefined),
      pick: (id) => core.current?.pick(id),
    };
    return () => {
      inEditor.current = null;
    };
  }, [inEditor]);
  // A drag that left says nothing: it is over when it stops moving over the text.
  useEffect(() => {
    if (!drop) return;
    const t = setTimeout(() => setDrop(null), 200);
    return () => clearTimeout(t);
  }, [drop]);

  // While a selection is dragged out, the bubble waits.
  useEffect(() => {
    const el = root.current!;
    const down = () => setPressing(true);
    const up = () => {
      setPressing(false);
      requestAnimationFrame(() => setRect((r) => (r ? selectionRect() : r)));
    };
    const move = () => setRect((r) => (r ? selectionRect() : r));
    el.addEventListener("pointerdown", down);
    window.addEventListener("pointerup", up);
    window.addEventListener("pointercancel", up);
    window.addEventListener("scroll", move, true);
    window.addEventListener("resize", move);
    return () => {
      el.removeEventListener("pointerdown", down);
      window.removeEventListener("pointerup", up);
      window.removeEventListener("pointercancel", up);
      window.removeEventListener("scroll", move, true);
      window.removeEventListener("resize", move);
    };
  }, []);

  const openLink = () => {
    const r = selectionRect() ?? root.current!.getBoundingClientRect();
    core.current?.hold();
    setInsert(null);
    setLink({ url: core.current ? (sel.link ?? "") : "", at: { top: near(r, 170), left: inView(r.left, 320) } });
  };
  const openInsert = (slash: boolean) => {
    const r = slash ? (selectionRect() ?? root.current!.getBoundingClientRect()) : insertButton.current!.getBoundingClientRect();
    core.current?.hold();
    setLink(null);
    setInsert({ slash, at: { top: near(r, Math.min(INSERT_HEIGHT, window.innerHeight - 16)), left: inView(r.left, 270) } });
  };
  const apply = (id: FormatId) => (id === "link" ? openLink() : core.current?.apply(id));
  const closeTo = (then?: () => void) => {
    setInsert(null);
    setLink(null);
    if (then) then();
    else core.current?.focus();
  };

  // A dialog keeps the focus and the clicks inside itself, so there these are drawn in it.
  const [body, setBody] = useState<Element | null>(null);
  useEffect(() => setBody(box.current!.closest('[role="dialog"]') ? null : document.body), []);
  const pop = (node: ReactNode) => (body ? createPortal(node, body) : node);

  const left = max - size;
  const showBubble = !touch && sel.selected && rect && !pressing && !hidden && !link && !insert && (focused || bubble.current?.contains(document.activeElement));

  return (
    <div ref={box} className="flex flex-col">
      <div
        className={cn(
          "relative rounded-field border-2 bg-surface-raised px-3 py-2.5",
          full ? "border-error" : "border-focus-ring"
        )}
      >
        {empty ? (
          <span aria-hidden="true" className="rt pointer-events-none absolute left-3 top-2.5 !text-secondary">
            {placeholder}
          </span>
        ) : null}
        {/* Lexical handles the keys and writes the children. */}
        <div
          ref={root}
          role="textbox"
          tabIndex={0}
          contentEditable
          suppressContentEditableWarning
          aria-multiline="true"
          aria-label={label}
          aria-describedby={describedBy}
          aria-placeholder={placeholder}
          className="rt rt-editor"
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
        />
        {files ? spots.map((s) => createPortal(<files.Block {...s.file} edit={{ picked: picked === s.key, setSmall: (small) => core.current?.setFile(s.key, { small }) }} />, s.el, s.key)) : null}
        {drop ? (
          // 10 px: the text starts under the field's padding.
          <div aria-hidden="true" style={{ top: drop.top + 10 }} className="pointer-events-none absolute inset-x-2 z-[2] h-[3px] -translate-y-1/2 rounded-full bg-[var(--text-primary)]">
            <span className="absolute left-2 top-1/2 -translate-y-1/2 rounded-full bg-[var(--text-primary)] px-2.5 py-0.5 text-xs font-bold leading-4 text-[var(--surface-raised)]">
              Drop here · {filesText(drop.count)}
            </span>
          </div>
        ) : null}
      </div>

      <div className="mt-1 flex min-h-9 flex-wrap items-center gap-x-2 gap-y-1 text-[13px] leading-5 text-secondary">
        {touch ? null : (
          <>
            <Button
              ref={insertButton}
              variant="ghost"
              size="sm"
              aria-haspopup="menu"
              aria-expanded={!!insert && !insert.slash}
              className="-ml-2 !px-2 text-[13px] text-secondary"
              {...keepFocus}
              onClick={() => (insert ? closeTo() : openInsert(false))}
            >
              <Plus aria-hidden="true" strokeWidth={2} className="!size-4" />
              Insert
            </Button>
            <span aria-hidden="true" className="min-w-0 flex-1 truncate">
              Select text to format · <Typed>- </Typed> <Typed>[] </Typed> <Typed># </Typed>
            </span>
            {slot ? (
              <button
                type="button"
                title={files ? `Add a file (${ADD_KEYS})` : SAVE_FIRST}
                aria-label={files ? "Add a file" : `Add a file. ${SAVE_FIRST}`}
                aria-disabled={!files}
                {...keepFocus}
                onClick={() => void pick()}
                className={cn("relative ml-auto grid size-9 place-items-center rounded-control before:absolute before:-inset-1 before:content-[''] hover:bg-surface-sunken hover:text-primary aria-disabled:opacity-45", FOCUS)}
              >
                <Paperclip aria-hidden="true" strokeWidth={2} className="size-4" />
              </button>
            ) : null}
          </>
        )}
        {left <= COUNT_FROM ? (
          <span className={cn("tabular-nums", touch && "ml-auto", left <= 0 && "font-bold text-error")}>
            {full || left <= 0 ? "Limit reached" : `${left.toLocaleString("en-US")} ${left === 1 ? "character" : "characters"} left`}
          </span>
        ) : null}
        <span aria-live="polite" className="sr-only">
          {full || left <= 0 ? "Limit reached" : left <= 500 ? "500 characters left" : ""}
        </span>
      </div>
      {note ? (
        <div role="status" className="flex min-h-9 flex-wrap items-center gap-x-2 text-[13px] leading-5 text-secondary">
          {note !== "formats" ? (
            <span>{NOTES[note]}</span>
          ) : (
            <>
              <span>Pasted with basic formatting</span>
              <Button
                variant="text"
                size="sm"
                className="text-[13px]"
                onClick={() => {
                  setNote(null);
                  core.current?.pastePlain();
                }}
              >
                Paste as plain text
              </Button>
            </>
          )}
          <Button variant="text" size="sm" className="text-[13px] !text-secondary" onClick={() => setNote(null)}>
            OK
          </Button>
        </div>
      ) : null}

      {showBubble
        ? pop(
            <Bubble
              ref={bubble}
              rect={rect}
              sel={sel}
              apply={apply}
              onEscape={() => {
                setHidden(true);
                core.current?.focus();
              }}
              onSubtasks={
                onSubtasks && sel.checks
                  ? () => {
                      const picked = core.current?.selectedChecks();
                      if (picked?.lines.length) onSubtasks(picked.text, picked.lines);
                    }
                  : undefined
              }
            />
          )
        : null}
      {insert
        ? pop(
            <InsertMenu
              at={insert.at}
              file={slot ? { off: !files } : null}
              onFile={() => closeTo(() => void (core.current?.focus(), pick()))}
              onPick={(id) => closeTo(() => core.current?.apply(id))}
              onClose={(typed) => closeTo(insert.slash ? () => core.current?.type(`/${typed ?? ""}`) : undefined)}
              onLeave={() => setInsert(null)}
            />
          )
        : null}
      {link ? pop(<LinkBox at={link.at} url={link.url} onSave={(url) => closeTo(() => core.current?.setLink(url))} onClose={() => closeTo()} />) : null}
      {touch ? (
        <PhoneTools root={root} focused={focused || !!link} active={sel.formats} tick={size} apply={apply} add={slot ? { title: files?.title ?? null, pick: (how) => void pick(how) } : null} portal={pop} onHide={() => root.current?.blur()} />
      ) : null}
    </div>
  );
}

type Note = "formats" | "image" | "nofiles" | "unsaved";
const NOTES: Record<Exclude<Note, "formats">, string> = {
  image: "Images on web pages can't be pasted. Save the image, then add it.",
  nofiles: "Files can be added to a task, not here.",
  unsaved: SAVE_FIRST,
};
const ADD_KEYS = typeof navigator !== "undefined" && /Mac|iPhone|iPad/.test(navigator.platform) ? "⌘⇧U" : "Ctrl+Shift+U";
const COUNT_FROM = 1000;
const INSERT_HEIGHT = 40 * (INSERT.length + 1) + 10;

const FILE_LABEL = "Image or file";

const Typed = ({ children }: { children: string }) => <code className="rounded-[5px] bg-surface-sunken px-1 font-mono text-xs">{children.trim()}</code>;

// ------------------------------------------------------------------- bubble

function Bubble({
  ref,
  rect,
  sel,
  apply,
  onEscape,
  onSubtasks,
}: {
  ref: React.RefObject<HTMLDivElement | null>;
  rect: DOMRect;
  sel: SelectionState;
  apply: (id: FormatId) => void;
  onEscape: () => void;
  onSubtasks?: () => void;
}) {
  const [style, setStyle] = useState<CSSProperties>({ visibility: "hidden" });
  const wide = !!onSubtasks;
  useLayoutEffect(() => {
    const { width, height } = ref.current!.getBoundingClientRect();
    const above = rect.top - height - GAP;
    setStyle({ top: above >= 8 ? above : Math.min(rect.bottom + GAP, window.innerHeight - height - 8), left: inView(rect.left + rect.width / 2 - width / 2, width) });
  }, [rect, ref, wide]);
  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    const buttons = [...e.currentTarget.querySelectorAll("button")];
    const at = buttons.indexOf(document.activeElement as HTMLButtonElement);
    const to = { ArrowRight: at + 1, ArrowLeft: at - 1, Home: 0, End: buttons.length - 1 }[e.key];
    if (to !== undefined) buttons[(to + buttons.length) % buttons.length].focus();
    else if (e.key === "Escape") onEscape();
    else return;
    e.preventDefault();
    e.stopPropagation();
  };
  return (
    <div
      ref={ref}
      role="toolbar"
      aria-label="Format the selected text"
      tabIndex={-1}
      {...{ [RICH_POP]: "" }}
      {...keepFocus}
      onKeyDown={onKeyDown}
      style={style}
      className={cn("fixed flex flex-col rounded-[10px] bg-[var(--text-primary)] p-1 text-[var(--surface-raised)] shadow-overlay", LAYER.popover)}
    >
      <div className="flex items-center">
        {BUBBLE.map((group, g) => (
          <div key={g} className={cn("flex items-center", g > 0 && "ml-1 border-l border-[color:color-mix(in_srgb,var(--surface-raised)_35%,transparent)] pl-1")}>
            {group.map((id, i) => {
              const { icon: Icon, label } = FORMATS[id];
              const on = sel.formats.has(id);
              return (
                <button
                  key={id}
                  type="button"
                  tabIndex={g + i === 0 ? 0 : -1}
                  aria-label={label}
                  aria-pressed={on}
                  aria-keyshortcuts={keyText(id, false) || undefined}
                  title={`${label} (${keyText(id)})`}
                  onClick={() => apply(id)}
                  className={cn(
                    "grid size-[34px] place-items-center rounded-[7px] hover:bg-[color:color-mix(in_srgb,var(--surface-raised)_18%,transparent)]",
                    "focus-visible:[outline-style:solid] focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-current",
                    on && "bg-[var(--surface-raised)] text-[var(--text-primary)] hover:bg-[var(--surface-raised)]"
                  )}
                >
                  <Icon aria-hidden="true" strokeWidth={2.25} className="size-4" />
                </button>
              );
            })}
          </div>
        ))}
      </div>
      {onSubtasks ? (
        <button
          type="button"
          tabIndex={-1}
          onClick={onSubtasks}
          className="mt-1 flex min-h-[34px] items-center gap-1 rounded-[7px] border-t border-[color:color-mix(in_srgb,var(--surface-raised)_35%,transparent)] px-2 text-left text-[13px] leading-5 hover:bg-[color:color-mix(in_srgb,var(--surface-raised)_18%,transparent)] focus-visible:[outline-style:solid] focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-current"
        >
          {sel.checks} checklist {sel.checks === 1 ? "line" : "lines"} · <b className="font-bold underline underline-offset-2">Turn into subtasks</b>
        </button>
      ) : null}
    </div>
  );
}

// -------------------------------------------------------------- insert menu

function InsertMenu({ at, file, onFile, onPick, onClose, onLeave }: { at: At; /** Null where there are no files. */ file: { off: boolean } | null; onFile: () => void; onPick: (id: FormatId) => void; onClose: (typed?: string) => void; onLeave: () => void }) {
  const menu = useRef<HTMLDivElement>(null);
  useEffect(() => menu.current?.querySelector("button")?.focus(), []);
  useOutside(menu, onLeave);
  /** What was typed after the slash: "quo" goes to Quote. */
  const typed = useRef("");
  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    const items = [...e.currentTarget.querySelectorAll<HTMLButtonElement>("button:not(:disabled)")];
    const i = items.indexOf(document.activeElement as HTMLButtonElement);
    const to = { ArrowDown: i + 1, ArrowUp: i - 1, Home: 0, End: items.length - 1 }[e.key];
    if (to !== undefined) items[(to + items.length) % items.length].focus();
    else if (e.key === "Escape" || e.key === "Tab") onClose();
    else if (e.key === "Backspace") {
      if (!typed.current) onClose();
      typed.current = typed.current.slice(0, -1);
    } else if (e.key.length === 1 && (e.key !== " " || typed.current) && !e.ctrlKey && !e.metaKey) {
      typed.current += e.key;
      const words = ` ${typed.current.toLowerCase()}`;
      const found = [...INSERT.map((id) => FORMATS[id].label), ...(file && !file.off ? [FILE_LABEL] : [])].findIndex((l) => ` ${l.toLowerCase()}`.includes(words));
      if (found >= 0) items[found].focus();
      // Written on: it was only a slash.
      else onClose(typed.current);
    }
    else return;
    e.preventDefault();
    e.stopPropagation();
  };
  return (
    <div
      ref={menu}
      role="menu"
      aria-label="Insert"
      tabIndex={-1}
      {...{ [RICH_POP]: "" }}
      onKeyDown={onKeyDown}
      style={at}
      className={cn(CARD, "max-h-[calc(100dvh-16px)] w-[270px] overflow-y-auto p-1")}
    >
      {INSERT.map((id) => {
        const { icon: Icon, label } = FORMATS[id];
        return (
          <button
            key={id}
            type="button"
            role="menuitem"
            tabIndex={-1}
            onClick={() => onPick(id)}
            className={cn("flex min-h-10 w-full items-center gap-3 rounded-control px-3 text-left text-sm leading-5 hover:bg-surface-sunken focus:bg-surface-sunken", FOCUS, "focus-visible:-outline-offset-2")}
          >
            <Icon aria-hidden="true" strokeWidth={2} className="size-4 shrink-0 text-secondary" />
            <span className="flex-1">{label}</span>
            <kbd className="font-body text-xs text-secondary">{keyText(id) || FORMATS[id].typed}</kbd>
          </button>
        );
      })}
      {file ? (
        <button
          type="button"
          role="menuitem"
          tabIndex={-1}
          disabled={file.off}
          onClick={onFile}
          className={cn("flex min-h-10 w-full items-center gap-3 rounded-control px-3 py-1 text-left text-sm leading-5 hover:bg-surface-sunken focus:bg-surface-sunken disabled:text-secondary", FOCUS, "focus-visible:-outline-offset-2")}
        >
          <Paperclip aria-hidden="true" strokeWidth={2} className="size-4 shrink-0 text-secondary" />
          <span className="flex-1">
            {FILE_LABEL}
            {file.off ? <span className="block text-xs leading-4">{SAVE_FIRST}</span> : null}
          </span>
          {file.off ? null : <kbd className="font-body text-xs text-secondary">{ADD_KEYS}</kbd>}
        </button>
      ) : null}
    </div>
  );
}

function useOutside(ref: React.RefObject<HTMLElement | null>, onLeave: () => void) {
  const leave = useRef(onLeave);
  useLayoutEffect(() => {
    leave.current = onLeave;
  });
  useEffect(() => {
    const down = (e: PointerEvent) => {
      if (!ref.current?.contains(e.target as Node)) leave.current();
    };
    document.addEventListener("pointerdown", down, true);
    return () => document.removeEventListener("pointerdown", down, true);
  }, [ref]);
}

// --------------------------------------------------------------------- link

function LinkBox({ at, url, onSave, onClose }: { at: At; url: string; onSave: (url: string | null) => void; onClose: () => void }) {
  const [value, setValue] = useState(url);
  const [wrong, setWrong] = useState(false);
  const id = useId();
  const box = useRef<HTMLDivElement>(null);
  const field = useRef<HTMLInputElement>(null);
  useEffect(() => field.current?.select(), []);
  useEffect(() => field.current?.focus(), []);
  useOutside(box, onClose);
  const save = () => {
    const raw = value.trim();
    // "x.com/a" is meant as a web address.
    const href = safeHref(raw) ?? (/^[\w-]+(\.[\w-]+)+([/?#]\S*)?$/.test(raw) ? safeHref(`https://${raw}`) : null);
    if (href) return onSave(href);
    setWrong(true);
    field.current?.focus();
  };
  return (
    // eslint-disable-next-line jsx-a11y/no-noninteractive-element-interactions -- Escape in its fields closes it
    <div
      ref={box}
      role="group"
      aria-label="Link"
      {...{ [RICH_POP]: "" }}
      style={at}
      className={cn(CARD, "flex w-[320px] max-w-[calc(100vw-16px)] flex-col gap-2 p-3")}
      onKeyDown={(e) => {
        if (e.key !== "Escape") return;
        e.preventDefault();
        e.stopPropagation();
        onClose();
      }}
    >
      <div className="flex flex-col gap-1.5">
        <label htmlFor={id} className={fieldLabelClasses}>
          Address
        </label>
        <Input
          id={id}
          ref={field}
          type="url"
          inputMode="url"
          autoComplete="off"
          placeholder="https://"
          value={value}
          invalid={wrong}
          onChange={(e) => {
            setValue(e.target.value);
            setWrong(false);
          }}
          onKeyDown={(e) => {
            if (e.key !== "Enter") return;
            e.preventDefault();
            save();
          }}
        />
      </div>
      {wrong ? (
        <p role="alert" className="text-[13px] leading-5 text-error">
          Use a web or email address, like https://example.com
        </p>
      ) : null}
      <div className="flex justify-end gap-2">
        {url ? (
          <Button variant="ghost" size="sm" className="mr-auto" onClick={() => onSave(null)}>
            Remove
          </Button>
        ) : null}
        <Button size="sm" onClick={save}>
          Save
        </Button>
      </div>
    </div>
  );
}

// -------------------------------------------------------------------- phone

/** How much of the window's foot the on-screen keyboard covers. */
function useKeyboardTop(): number {
  const [covered, setCovered] = useState(0);
  useEffect(() => {
    const vv = window.visualViewport;
    if (!vv) return;
    const read = () => setCovered(Math.max(0, Math.round(window.innerHeight - vv.height - vv.offsetTop)));
    read();
    vv.addEventListener("resize", read);
    vv.addEventListener("scroll", read);
    return () => {
      vv.removeEventListener("resize", read);
      vv.removeEventListener("scroll", read);
    };
  }, []);
  return covered;
}

/** From the camera, the photos or the files of the phone. */
function AddSheet({ title, onPick }: { title: string | null; onPick: (how: Parameters<typeof pickFiles>[0]) => void }) {
  if (title === null) return <p className="border-b border-border px-4 py-3 text-sm leading-5 text-secondary">{SAVE_FIRST}</p>;
  const name = `Add to “${title}”`;
  const from = [
    { label: "Take photo", icon: Camera, how: { accept: ACCEPT_IMAGES, capture: "environment" } },
    { label: "Photo library", icon: ImageIcon, how: { accept: ACCEPT_IMAGES } },
    { label: "Choose file", icon: FolderOpen, how: { accept: ACCEPT } },
  ] as const;
  return (
    <div role="group" aria-label={name} className="border-b border-border p-2">
      <p className="truncate px-3 py-1 text-[13px] font-bold leading-5">{name}</p>
      {from.map(({ label, icon: Icon, how }) => (
        <button key={label} type="button" onClick={() => onPick(how)} className="flex min-h-12 w-full items-center gap-3 rounded-control px-3 text-left text-[15px] leading-5 active:bg-surface-sunken">
          <Icon aria-hidden="true" strokeWidth={2} className="size-5 shrink-0 text-secondary" />
          {label}
        </button>
      ))}
    </div>
  );
}

function PhoneTools({
  root,
  focused,
  active,
  tick,
  apply,
  add,
  portal,
  onHide,
}: {
  root: React.RefObject<HTMLDivElement | null>;
  focused: boolean;
  active: ReadonlySet<FormatId>;
  /** Changes as the text does: the caret may have moved. */
  tick: number;
  apply: (id: FormatId) => void;
  /** Null where there are no files. */
  add: { title: string | null; pick: (how: Parameters<typeof pickFiles>[0]) => void } | null;
  portal: (node: ReactNode) => ReactNode;
  onHide: () => void;
}) {
  const bottom = useKeyboardTop();
  const [more, setMore] = useState<"formats" | "file" | null>(null);

  // The line being written stays 16 px above the row.
  useEffect(() => {
    if (!focused) return;
    const t = setTimeout(() => {
      const s = window.getSelection();
      const el = root.current;
      if (!s?.rangeCount || !el?.contains(s.anchorNode)) return;
      const range = s.getRangeAt(0);
      const at = range.getClientRects()[0] ?? (s.anchorNode instanceof Element ? s.anchorNode : s.anchorNode?.parentElement)?.getBoundingClientRect();
      const over = at ? at.bottom + 16 - (window.innerHeight - bottom - ROW_HEIGHT) : 0;
      if (over <= 0) return;
      let scroller = el.parentElement;
      while (scroller && !(scroller.scrollHeight > scroller.clientHeight && /auto|scroll/.test(getComputedStyle(scroller).overflowY))) scroller = scroller.parentElement;
      (scroller ?? document.scrollingElement)?.scrollBy({ top: over });
    }, 60);
    return () => clearTimeout(t);
  }, [bottom, focused, tick, root]);

  if (!focused) return null;
  const tool = (id: FormatId) => {
    const { icon: Icon, label } = FORMATS[id];
    return (
      <button
        key={id}
        type="button"
        aria-label={label}
        aria-pressed={active.has(id)}
        onClick={() => apply(id)}
        className={cn("grid size-11 shrink-0 place-items-center rounded-control", active.has(id) && "bg-accent-subtle text-accent-text")}
      >
        <Icon aria-hidden="true" strokeWidth={2.25} className="size-5" />
      </button>
    );
  };
  return (
    <>
      {/* Room to scroll the last lines above the keyboard and the row. */}
      <div aria-hidden="true" style={{ height: bottom + ROW_HEIGHT }} />
      {portal(
        <div
          {...{ [RICH_POP]: "" }}
          {...keepFocus}
          style={{ bottom }}
          className={cn("fixed inset-x-0 border-t border-border bg-surface-raised text-primary shadow-overlay", LAYER.popover, !bottom && "pb-[env(safe-area-inset-bottom)]")}
        >
          {more === "file" && add ? (
            <AddSheet
              title={add.title}
              onPick={(how) => {
                setMore(null);
                add.pick(how);
              }}
            />
          ) : null}
          {more === "formats" ? (
            <div role="group" aria-label="More formats" className="grid grid-cols-4 gap-1 border-b border-border p-2">
              {PHONE_MORE.map((id) => {
                const { icon: Icon, label, short } = FORMATS[id];
                return (
                  <button
                    key={id}
                    type="button"
                    aria-pressed={active.has(id)}
                    onClick={() => {
                      setMore(null);
                      apply(id);
                    }}
                    className={cn("flex min-h-16 flex-col items-center justify-center gap-1 rounded-control text-xs leading-4", active.has(id) && "bg-accent-subtle text-accent-text")}
                  >
                    <Icon aria-hidden="true" strokeWidth={2} className="size-5" />
                    {short ?? label}
                  </button>
                );
              })}
            </div>
          ) : null}
          <div role="toolbar" aria-label="Format" className="flex items-center gap-0.5 overflow-x-auto px-1 py-1">
            {PHONE_ROW.map((group, g) => (
              <div key={g} className={cn("flex items-center gap-0.5", g > 0 && "border-l border-border pl-0.5")}>
                {group.map(tool)}
              </div>
            ))}
            {add ? (
              <button
                type="button"
                aria-label="Add a file"
                aria-expanded={more === "file"}
                onClick={() => setMore((m) => (m === "file" ? null : "file"))}
                className={cn("grid size-11 shrink-0 place-items-center rounded-control border-l border-border", more === "file" && "bg-surface-sunken")}
              >
                <Paperclip aria-hidden="true" strokeWidth={2} className="size-5" />
              </button>
            ) : null}
            <button
              type="button"
              aria-label="More formats"
              aria-expanded={more === "formats"}
              onClick={() => setMore((m) => (m === "formats" ? null : "formats"))}
              className={cn("ml-auto grid size-11 shrink-0 place-items-center rounded-control", more === "formats" && "bg-surface-sunken")}
            >
              <Ellipsis aria-hidden="true" strokeWidth={2.25} className="size-5" />
            </button>
            <button type="button" aria-label="Hide keyboard" onClick={onHide} className="grid size-11 shrink-0 place-items-center rounded-control">
              <KeyboardOff aria-hidden="true" strokeWidth={2} className="size-5" />
            </button>
          </div>
        </div>
      )}
    </>
  );
}
