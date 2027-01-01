"use client";
import { Fragment, useContext, useId, useMemo, type ReactNode } from "react";
import { Check } from "lucide-react";
import { BOLD, CODE, ITALIC, STRIKE, parseRich, type Block, type ListBlock, type Run } from "@/lib/richText";
import { FilesContext } from "./filesSlot";

/** FEAT-30: a description as it reads. Links open, checkboxes tick (when `onCheck` is given), nothing else is a control. */
export function RichReader({ text, onCheck }: { text: string; onCheck?: (line: number, checked: boolean) => void }) {
  const blocks = useMemo(() => parseRich(text), [text]);
  return <div className="rt">{drawBlocks(blocks, onCheck)}</div>;
}

type OnCheck = ((line: number, checked: boolean) => void) | undefined;

function drawBlocks(blocks: readonly Block[], onCheck: OnCheck): ReactNode[] {
  const out: ReactNode[] = [];
  for (let i = 0; i < blocks.length; ) {
    const b = blocks[i];
    const line = b.line ?? i;
    if (b.type === "li") {
      let end = i;
      while (blocks[end]?.type === "li") end++;
      out.push(...drawLists(blocks.slice(i, end) as ListBlock[], 0, onCheck));
      i = end;
      continue;
    }
    if (b.type === "quote") {
      const lines: ReactNode[] = [];
      for (; blocks[i]?.type === "quote"; i++) {
        const q = blocks[i] as Extract<Block, { type: "quote" }>;
        lines.push(
          <span key={q.line} data-line={q.line} className="block min-h-[1.55em]">
            <Runs runs={q.runs} />
          </span>
        );
      }
      out.push(
        <blockquote key={line} className="rt-quote">
          {lines}
        </blockquote>
      );
      continue;
    }
    i++;
    if (b.type === "file") out.push(<FileLine key={line} id={b.id} alt={b.alt} small={b.small} />);
    else if (b.type === "hr") out.push(<hr key={line} data-line={line} className="rt-hr" />);
    else if (b.type === "code")
      out.push(
        <pre key={line} data-line={line} className="rt-code">
          <code>{b.text}</code>
        </pre>
      );
    else if (b.type === "h") {
      const H = b.level === 1 ? "h3" : "h4";
      out.push(
        <H key={line} data-line={line} className={b.level === 1 ? "rt-h1" : "rt-h2"}>
          <Runs runs={b.runs} />
        </H>
      );
    } else
      out.push(
        <p key={line} data-line={line} className="rt-p">
          <Runs runs={b.runs} />
        </p>
      );
  }
  return out;
}

/** FEAT-31: nothing where there are no files (and nothing for one that is gone). */
function FileLine(file: { id: string; alt: string; small: boolean }) {
  const files = useContext(FilesContext);
  return files && files !== "unsaved" ? <files.Block {...file} /> : null;
}

const LIST_CLASS = { ul: "rt-list rt-ul", ol: "rt-list rt-ol", check: "rt-list rt-check" } as const;

/** One level of a list: an item, then everything deeper under it; another kind at the same level is another list. */
function drawLists(items: readonly ListBlock[], depth: number, onCheck: OnCheck): ReactNode[] {
  const out: ReactNode[] = [];
  for (let i = 0; i < items.length; ) {
    const { kind, start, line } = items[i];
    const rows: ReactNode[] = [];
    while (i < items.length && items[i].kind === kind) {
      const item = items[i++];
      const from = i;
      while (i < items.length && items[i].depth > depth) i++;
      const under = i > from ? drawLists(items.slice(from, i), depth + 1, onCheck) : null;
      rows.push(
        kind === "check" ? (
          <li key={item.line}>
            <CheckLine item={item} onCheck={onCheck} />
            {under}
          </li>
        ) : (
          <li key={item.line}>
            <span data-line={item.line}>
              <Runs runs={item.runs} />
            </span>
            {under}
          </li>
        )
      );
    }
    const List = kind === "ol" ? "ol" : "ul";
    out.push(
      // role: Safari drops a list's role when it draws no marks.
      <List key={line} className={LIST_CLASS[kind]} {...(kind === "ol" && start !== 1 ? { start } : {})} {...(kind === "check" ? { role: "list" } : {})}>
        {rows}
      </List>
    );
  }
  return out;
}

function CheckLine({ item, onCheck }: { item: ListBlock; onCheck: OnCheck }) {
  const id = useId();
  return (
    <div className={item.checked ? "rt-item rt-done" : "rt-item"}>
      {/* The square alone ticks; the words open the editor, like any other words. */}
      {/* eslint-disable-next-line jsx-a11y/label-has-associated-control -- it wraps the input; the words name it */}
      <label className="rt-box">
        <input
          type="checkbox"
          aria-labelledby={id}
          checked={item.checked}
          disabled={!onCheck}
          onChange={(e) => onCheck?.(item.line!, e.target.checked)}
        />
        <span aria-hidden="true" className="rt-mark grid place-items-center">
          <Check strokeWidth={3} />
        </span>
      </label>
      <span id={id} data-line={item.line}>
        <Runs runs={item.runs} />
      </span>
    </div>
  );
}

export function Runs({ runs }: { runs: readonly Run[] }) {
  return (
    <>
      {runs.map((r, i) => {
        let node: ReactNode = r.text;
        if (r.marks & CODE) node = <code className="rt-inline-code">{node}</code>;
        if (r.marks & STRIKE) node = <s className="rt-s">{node}</s>;
        if (r.marks & ITALIC) node = <em className="rt-i">{node}</em>;
        if (r.marks & BOLD) node = <strong className="rt-b">{node}</strong>;
        if (r.href)
          node = (
            <a href={r.href} target="_blank" rel="noopener noreferrer nofollow" className="rt-link">
              {node}
            </a>
          );
        return <Fragment key={i}>{node}</Fragment>;
      })}
    </>
  );
}

/** Where in the text a click on the reader fell: the line, and the characters before it there. */
export function pointIn(root: HTMLElement, x: number, y: number): { line: number; offset: number } | null {
  const doc = root.ownerDocument as Document & {
    caretPositionFromPoint?: (x: number, y: number) => { offsetNode: Node; offset: number } | null;
    caretRangeFromPoint?: (x: number, y: number) => Range | null;
  };
  const pos = doc.caretPositionFromPoint?.(x, y);
  const range = pos ? null : doc.caretRangeFromPoint?.(x, y);
  const node = pos?.offsetNode ?? range?.startContainer;
  const offset = pos?.offset ?? range?.startOffset ?? 0;
  const el = (node instanceof Element ? node : node?.parentElement)?.closest<HTMLElement>("[data-line]");
  if (!node || !el || !root.contains(el)) return null;
  const before = doc.createRange();
  before.selectNodeContents(el);
  before.setEnd(node, offset);
  return { line: Number(el.dataset.line), offset: before.toString().length };
}
