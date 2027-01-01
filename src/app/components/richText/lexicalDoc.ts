import {
  $createLineBreakNode,
  $createParagraphNode,
  $createTextNode,
  $getRoot,
  $isElementNode,
  $isLineBreakNode,
  $isTextNode,
  DecoratorNode,
  type DOMExportOutput,
  type ElementNode,
  type Klass,
  type LexicalNode,
  type NodeKey,
  type SerializedLexicalNode,
} from "lexical";
import { $createCodeNode, $isCodeNode, CodeNode } from "@lexical/code-core";
import { $createLinkNode, $isLinkNode, LinkNode } from "@lexical/link";
import { $createListItemNode, $createListNode, $isListItemNode, $isListNode, ListItemNode, ListNode, type ListType } from "@lexical/list";
import { $createHeadingNode, $createQuoteNode, $isHeadingNode, $isQuoteNode, HeadingNode, QuoteNode } from "@lexical/rich-text";
import { BOLD, CODE, ITALIC, STRIKE, parseRich, safeHref, writeRich, type Block, type ListKind, type Run } from "@/lib/richText";

/** FEAT-30: a description's blocks as the editor's nodes, and back. */

// ------------------------------------------------------------------ divider

export class DividerNode extends DecoratorNode<null> {
  static getType(): string {
    return "rt-divider";
  }
  static clone(node: DividerNode): DividerNode {
    return new DividerNode(node.__key);
  }
  static importJSON(): DividerNode {
    return $createDividerNode();
  }
  constructor(key?: NodeKey) {
    super(key);
  }
  exportJSON(): SerializedLexicalNode {
    return { type: "rt-divider", version: 1 };
  }
  createDOM(): HTMLElement {
    const hr = document.createElement("hr");
    hr.className = "rt-hr";
    return hr;
  }
  exportDOM(): DOMExportOutput {
    return { element: document.createElement("hr") };
  }
  updateDOM(): false {
    return false;
  }
  isInline(): false {
    return false;
  }
  getTextContent(): string {
    return "\n";
  }
  decorate(): null {
    return null;
  }
}
export const $createDividerNode = () => new DividerNode();

// --------------------------------------------------------------------- file

export interface FileInText {
  id: string;
  alt: string;
  small: boolean;
}
/** FEAT-31: a file's place. What is in it is drawn by React (`RichEditor`), which is told of it by `decorate`. */
export class FileNode extends DecoratorNode<FileInText> {
  __file: FileInText;
  static getType(): string {
    return "rt-file";
  }
  static clone(node: FileNode): FileNode {
    return new FileNode(node.__file, node.__key);
  }
  static importJSON(json: SerializedLexicalNode & Partial<FileInText>): FileNode {
    return $createFileNode({ id: String(json.id ?? ""), alt: String(json.alt ?? ""), small: json.small === true });
  }
  constructor(file: FileInText, key?: NodeKey) {
    super(key);
    this.__file = file;
  }
  exportJSON(): SerializedLexicalNode & FileInText {
    return { ...this.getFile(), type: "rt-file", version: 1 };
  }
  createDOM(): HTMLElement {
    const el = document.createElement("div");
    el.className = "rt-file";
    return el;
  }
  /** Somewhere else only its name means anything. */
  exportDOM(): DOMExportOutput {
    const el = document.createElement("p");
    el.textContent = this.getFile().alt;
    return { element: el };
  }
  updateDOM(): false {
    return false;
  }
  isInline(): false {
    return false;
  }
  getTextContent(): string {
    return `${this.getFile().alt}\n`;
  }
  getFile(): FileInText {
    return this.getLatest().__file;
  }
  setFile(by: Partial<FileInText>): void {
    const node = this.getWritable();
    node.__file = { ...node.__file, ...by };
  }
  decorate(): FileInText {
    return this.getFile();
  }
}
export const $createFileNode = (file: FileInText) => new FileNode(file);
export const $isFileNode = (n: LexicalNode | null | undefined): n is FileNode => n instanceof FileNode;
export const $isDividerNode = (n: LexicalNode | null | undefined): n is DividerNode => n instanceof DividerNode;

export const RICH_NODES: Klass<LexicalNode>[] = [HeadingNode, QuoteNode, CodeNode, ListNode, ListItemNode, LinkNode, DividerNode, FileNode];
export const HEADING_TAGS = { 1: "h3", 2: "h4" } as const;
/** How far lists nest. */
export const LIST_DEPTH_MAX = 5;

// -------------------------------------------------------------- formats <-> bits

/** Lexical's own bits: bold 1, italic 2, strikethrough 4, code 16. */
const LEXICAL_CODE = 16;
const toLexical = (marks: number) => (marks & (BOLD | ITALIC | STRIKE)) | (marks & CODE ? LEXICAL_CODE : 0);
const fromLexical = (format: number) => (format & (BOLD | ITALIC | STRIKE)) | (format & LEXICAL_CODE ? CODE : 0);

// ------------------------------------------------------------- blocks to nodes

export function $runNodes(runs: readonly Run[]): LexicalNode[] {
  const out: LexicalNode[] = [];
  let link: LinkNode | null = null;
  for (const r of runs) {
    const text = $createTextNode(r.text).setFormat(toLexical(r.marks));
    if (r.href === undefined) {
      link = null;
      out.push(text);
    } else {
      if (link?.getURL() !== r.href) {
        link = $createLinkNode(r.href);
        out.push(link);
      }
      link.append(text);
    }
  }
  return out;
}

const LIST_TYPE: Record<ListKind, ListType> = { ul: "bullet", ol: "number", check: "check" };
const LIST_KIND: Record<ListType, ListKind> = { bullet: "ul", number: "ol", check: "check" };

/** Where each line of the text went: its node, and how many line breaks are before it there. */
export interface Placed {
  line: number;
  node: LexicalNode;
  skip: number;
}

export function $blockNodes(blocks: readonly Block[]): { nodes: LexicalNode[]; placed: Placed[] } {
  const nodes: LexicalNode[] = [];
  const placed: Placed[] = [];
  /** The list open at each level. */
  let lists: ListNode[] = [];
  let quote: { node: QuoteNode; lines: number } | null = null;
  const put = (node: ElementNode, runs: readonly Run[]) => {
    node.append(...$runNodes(runs));
    nodes.push(node);
    return node;
  };
  blocks.forEach((b, i) => {
    if (b.type !== "li") lists = [];
    if (b.type !== "quote") quote = null;
    let node: LexicalNode;
    let skip = 0;
    if (b.type === "li") {
      const depth = Math.min(b.depth, lists.length, LIST_DEPTH_MAX);
      lists = lists.slice(0, depth + 1);
      let list = lists[depth];
      if (!list || list.getListType() !== LIST_TYPE[b.kind]) {
        list = $createListNode(LIST_TYPE[b.kind], b.kind === "ol" ? b.start : 1);
        if (depth) lists[depth - 1].append($createListItemNode().append(list));
        else nodes.push(list);
        lists[depth] = list;
      }
      const item = $createListItemNode(b.kind === "check" ? b.checked : undefined);
      item.append(...$runNodes(b.runs));
      list.append(item);
      node = item;
    } else if (b.type === "quote") {
      if (quote) {
        quote.node.append($createLineBreakNode(), ...$runNodes(b.runs));
        skip = ++quote.lines;
      } else quote = { node: put($createQuoteNode(), b.runs) as QuoteNode, lines: 0 };
      node = quote.node;
    } else if (b.type === "h") node = put($createHeadingNode(HEADING_TAGS[b.level]), b.runs);
    else if (b.type === "hr") nodes.push((node = $createDividerNode()));
    else if (b.type === "file") nodes.push((node = $createFileNode({ id: b.id, alt: b.alt, small: b.small })));
    else if (b.type === "code") {
      const code = $createCodeNode();
      b.text.split("\n").forEach((t, k) => code.append(...(k ? [$createLineBreakNode()] : []), ...(t ? [$createTextNode(t)] : [])));
      nodes.push((node = code));
    } else node = put($createParagraphNode(), b.runs);
    placed.push({ line: b.line ?? i, node, skip });
  });
  return { nodes, placed };
}

/** Fills the (empty) editor. */
export function $load(text: string): Placed[] {
  const { nodes, placed } = $blockNodes(parseRich(text));
  const root = $getRoot().clear();
  root.append(...nodes);
  // The caret needs a line to stand on.
  if (root.isEmpty() || !$isElementNode(root.getLastChild())) root.append($createParagraphNode());
  return placed;
}

/** Puts the caret `offset` characters into what the line became, or at the end. */
export function $placeCaret(placed: readonly Placed[], at: { line: number; offset: number } | null): void {
  const hit = at && [...placed].reverse().find((p) => p.line <= at.line);
  if (!at || !hit || !$isElementNode(hit.node)) {
    $getRoot().selectEnd();
    return;
  }
  let left = at.offset;
  let skip = hit.skip;
  let last: LexicalNode | null = null;
  // A code block's lines are its own: the offset already counts them.
  const code = $isCodeNode(hit.node);
  const leaves = hit.node.getChildren().flatMap((n) => ($isLinkNode(n) ? n.getChildren() : [n]));
  for (const leaf of leaves) {
    if ($isLineBreakNode(leaf)) {
      if (code) left--;
      else if (skip-- <= 0) break;
      continue;
    }
    if (skip > 0 || !$isTextNode(leaf)) continue;
    last = leaf;
    const size = leaf.getTextContentSize();
    if (left <= size) {
      leaf.select(Math.max(0, left), Math.max(0, left));
      return;
    }
    left -= size;
  }
  if (last && $isTextNode(last)) last.select();
  else hit.node.selectStart();
}

// ------------------------------------------------------------- nodes to blocks

/** The element's text, one list of runs per line. */
function runLines(node: ElementNode): Run[][] {
  const lines: Run[][] = [[]];
  const walk = (el: ElementNode, href: string | undefined) => {
    for (const n of el.getChildren()) {
      if ($isLineBreakNode(n)) lines.push([]);
      else if ($isListNode(n)) continue;
      else if ($isTextNode(n)) {
        const marks = fromLexical(n.getFormat());
        const text = n.getTextContent();
        lines[lines.length - 1].push(href === undefined ? { text, marks } : { text, marks, href });
      } else if ($isElementNode(n)) walk(n, $isLinkNode(n) ? (safeHref(n.getURL()) ?? undefined) : href);
    }
  };
  walk(node, undefined);
  return lines;
}

/** The blocks there are now, and the node each came from. */
export function $readBlocks(): { blocks: Block[]; keys: NodeKey[] } {
  const blocks: Block[] = [];
  const keys: NodeKey[] = [];
  const put = (b: Block, n: LexicalNode) => {
    blocks.push(b);
    keys.push(n.getKey());
  };
  const list = (node: ListNode, depth: number) => {
    const kind = LIST_KIND[node.getListType()];
    let start = node.getStart();
    for (const item of node.getChildren()) {
      if (!$isListItemNode(item)) continue;
      const nested = item.getChildren().filter($isListNode);
      if (!nested.length || item.getChildrenSize() > nested.length)
        runLines(item).forEach((runs, i) =>
          put({ type: "li", kind, depth, checked: kind === "check" && i === 0 && item.getChecked() === true, start: start++, runs }, item)
        );
      nested.forEach((n) => list(n, depth + 1));
    }
  };
  for (const n of $getRoot().getChildren()) {
    if ($isListNode(n)) list(n, 0);
    else if ($isDividerNode(n)) put({ type: "hr" }, n);
    else if ($isFileNode(n)) put({ type: "file", ...n.getFile() }, n);
    else if ($isCodeNode(n)) put({ type: "code", text: n.getTextContent() }, n);
    else if ($isHeadingNode(n)) runLines(n).forEach((runs) => put({ type: "h", level: n.getTag() <= "h3" ? 1 : 2, runs }, n));
    else if ($isQuoteNode(n)) runLines(n).forEach((runs) => put({ type: "quote", runs }, n));
    else if ($isElementNode(n)) runLines(n).forEach((runs) => put({ type: "p", runs }, n));
  }
  return { blocks, keys };
}

export const $readText = (): string => writeRich($readBlocks().blocks);
