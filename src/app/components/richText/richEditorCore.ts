import {
  $addUpdateTag,
  $createParagraphNode,
  $createNodeSelection,
  $createTextNode,
  $getNearestNodeFromDOMNode,
  $getNodeByKey,
  $getRoot,
  $getSelection,
  $insertNodes,
  $isElementNode,
  $isNodeSelection,
  $isRangeSelection,
  $isTextNode,
  $setSelection,
  CLICK_COMMAND,
  COMMAND_PRIORITY_CRITICAL,
  COMMAND_PRIORITY_HIGH,
  DRAGOVER_COMMAND,
  DROP_COMMAND,
  FORMAT_TEXT_COMMAND,
  HISTORIC_TAG,
  HISTORY_MERGE_TAG,
  HISTORY_PUSH_TAG,
  INDENT_CONTENT_COMMAND,
  INSERT_LINE_BREAK_COMMAND,
  INSERT_PARAGRAPH_COMMAND,
  KEY_ARROW_DOWN_COMMAND,
  KEY_ARROW_UP_COMMAND,
  KEY_BACKSPACE_COMMAND,
  KEY_DELETE_COMMAND,
  KEY_DOWN_COMMAND,
  KEY_ENTER_COMMAND,
  KEY_ESCAPE_COMMAND,
  KEY_TAB_COMMAND,
  OUTDENT_CONTENT_COMMAND,
  PASTE_COMMAND,
  PASTE_TAG,
  UNDO_COMMAND,
  createEditor,
  mergeRegister,
  type BaseSelection,
  type ElementNode,
  type LexicalEditor,
  type LexicalNode,
  type NodeKey,
  type RangeSelection,
  type TextFormatType,
} from "lexical";
import { $createCodeNode, $isCodeNode } from "@lexical/code-core";
import { createEmptyHistoryState, registerHistory } from "@lexical/history";
import { $createLinkNode, $isLinkNode, $toggleLink, LinkNode } from "@lexical/link";
import {
  $isListItemNode,
  $isListNode,
  INSERT_CHECK_LIST_COMMAND,
  INSERT_ORDERED_LIST_COMMAND,
  INSERT_UNORDERED_LIST_COMMAND,
  REMOVE_LIST_COMMAND,
  registerCheckList,
  registerList,
} from "@lexical/list";
import { BOLD_ITALIC_STAR, BOLD_STAR, INLINE_CODE, ITALIC_STAR, STRIKETHROUGH, registerMarkdownShortcuts, type TextMatchTransformer } from "@lexical/markdown";
import { $createHeadingNode, $createQuoteNode, $isHeadingNode, $isQuoteNode, registerRichText } from "@lexical/rich-text";
import { $setBlocksType } from "@lexical/selection";
import { hasFormats, htmlToRich, type HtmlNode } from "@/lib/htmlToRich";
import { isUrl, parseRich, safeHref, writeRich, type Block } from "@/lib/richText";
import { formatOfKey, lineShortcut, type FormatId } from "./formats";
import { $blockNodes, $createDividerNode, $createFileNode, $isDividerNode, $isFileNode, FileNode, type FileInText, $load, $placeCaret, $readBlocks, $readText, HEADING_TAGS, LIST_DEPTH_MAX, RICH_NODES } from "./lexicalDoc";

const NAMESPACE = "gid-description";

export interface SelectionState {
  /** Words are selected (not just a caret). */
  selected: boolean;
  formats: ReadonlySet<FormatId>;
  /** The address of the link the caret is in. */
  link: string | null;
  /** Only checklist lines are selected, this many. */
  checks: number;
}
export const NO_SELECTION: SelectionState = { selected: false, formats: new Set(), link: null, checks: 0 };

/** FEAT-31: a file's block in the text, for React to draw in. */
export interface FileSpot {
  key: NodeKey;
  file: FileInText;
  el: HTMLElement;
}

export interface RichHost {
  /** The text after a change, as it is saved. */
  onText: (text: string) => void;
  onSelection: (state: SelectionState) => void;
  onDone: () => void;
  onLink: () => void;
  /** `/` at the start of a line. */
  onSlash: () => void;
  onFocusBubble: () => void;
  /** Pasted with formats (they can be taken back), or a web page's picture was left out. */
  onPasted: (what: "formats" | "image") => void;
  onLimit: () => void;
  /** FEAT-31: pasted, or dropped after the block `at`. */
  onFiles: (files: File[], at: number | null) => void;
  /** Files are held over the text: they would go after the block `at`, `top` px from its top. */
  onDropLine: (at: { top: number; count: number } | null) => void;
  /** The files in the text now, by their nodes' keys, and the one that is selected. */
  onFileNodes: (nodes: FileSpot[]) => void;
  onPicked: (key: NodeKey | null) => void;
  /** ⌘⇧U */
  onAddFile: () => void;
  /** Enter on a selected file. */
  onOpenFile: (id: string) => void;
  /** Backspace on a selected file. */
  onRemoveFile: (id: string) => void;
  /** Is it a file of this task? One pasted from another task is not. */
  knows: (id: string) => boolean;
}

export interface RichEditorCore {
  editor: LexicalEditor;
  apply: (id: FormatId) => void;
  /** Keeps the selection while a field has the focus; `setLink` and `focus` go back to it. */
  hold: () => void;
  focus: () => void;
  /** Null takes the link off. */
  setLink: (url: string | null) => void;
  type: (text: string) => void;
  /** Undoes the last paste and puts its words in without formats. */
  pastePlain: () => void;
  /** The text now, and the lines of it that the selected checklist items are. */
  selectedChecks: () => { text: string; lines: number[] };
  /** FEAT-31: after the block `at`, or at the caret. */
  insertFiles: (files: readonly { id: string; name: string }[], at?: number | null) => void;
  setFile: (key: NodeKey, by: Partial<FileInText>) => void;
  /** Takes a file's block out; the answer puts it back where it was. */
  takeOut: (id: string) => () => void;
  /** Selects a file's block. */
  pick: (id: string) => void;
  destroy: () => void;
}

const THEME = {
  paragraph: "rt-p",
  heading: { h3: "rt-h1", h4: "rt-h2" },
  quote: "rt-quote",
  code: "rt-code",
  link: "rt-link",
  text: { bold: "rt-b", italic: "rt-i", strikethrough: "rt-s", code: "rt-inline-code" },
  list: {
    ul: "rt-list rt-ul",
    ol: "rt-list rt-ol",
    checklist: "rt-check",
    nested: { listitem: "rt-nested" },
    listitemChecked: "rt-item rt-done",
    listitemUnchecked: "rt-item",
  },
};

/** "[words](address)" as it is typed. */
const LINK_TYPED: TextMatchTransformer = {
  dependencies: [LinkNode],
  regExp: /\[([^[\]]+)\]\(([^()\s]+)\)$/,
  trigger: ")",
  type: "text-match",
  replace: (node, match) => {
    const href = safeHref(match[2]);
    if (href) node.replace($createLinkNode(href).append($createTextNode(match[1]).setFormat(node.getFormat())));
  },
};

/** The line an inline node is on: a paragraph, a heading, a list item… */
function $blockOf(node: LexicalNode): ElementNode | null {
  let n: LexicalNode | null = node;
  while (n && !($isElementNode(n) && !n.isInline())) n = n.getParent();
  return n as ElementNode | null;
}

function $kindOf(block: ElementNode | null): FormatId | null {
  if ($isListItemNode(block)) {
    const list = block.getParent();
    return $isListNode(list) ? ({ bullet: "ul", number: "ol", check: "check" } as const)[list.getListType()] : null;
  }
  if ($isHeadingNode(block)) return block.getTag() === HEADING_TAGS[1] ? "h1" : "h2";
  return $isQuoteNode(block) ? "quote" : $isCodeNode(block) ? "codeblock" : null;
}

const $linkAt = (node: LexicalNode): LinkNode | null => {
  const parent = node.getParent();
  return $isLinkNode(node) ? node : $isLinkNode(parent) ? parent : null;
};

/** The lines the selection touches. */
function $selectedBlocks(s: RangeSelection): ElementNode[] {
  const blocks = new Map<NodeKey, ElementNode>();
  for (const n of s.getNodes()) {
    // An item also holds the lists under it: it counts only through its own words.
    if ($isListNode(n) || ($isListItemNode(n) && !n.isEmpty())) continue;
    const b = $blockOf(n);
    if (b && !$isListNode(b)) blocks.set(b.getKey(), b);
  }
  return [...blocks.values()];
}

function $state(): SelectionState {
  const s = $getSelection();
  if (!$isRangeSelection(s)) return NO_SELECTION;
  const formats = new Set<FormatId>();
  for (const [name, id] of [["bold", "bold"], ["italic", "italic"], ["strikethrough", "strike"], ["code", "code"]] as const) if (s.hasFormat(name)) formats.add(id);
  const anchor = s.anchor.getNode();
  const kind = $kindOf($blockOf(anchor));
  if (kind) formats.add(kind);
  const link = $linkAt(anchor) ?? $linkAt(s.focus.getNode());
  if (link) formats.add("link");
  const selected = !s.isCollapsed() && s.getTextContent().trim() !== "";
  let checks = 0;
  if (selected && kind === "check") {
    const blocks = $selectedBlocks(s);
    if (blocks.every((b) => $kindOf(b) === "check")) checks = blocks.length;
  }
  return { selected, formats, link: link?.getURL() ?? null, checks };
}

const $inCode = () => {
  const s = $getSelection();
  return $isRangeSelection(s) && $isCodeNode($blockOf(s.anchor.getNode()));
};

/** At the very start of a line that isn't code. */
function $atLineStart(s: BaseSelection | null): s is RangeSelection {
  if (!$isRangeSelection(s) || !s.isCollapsed() || s.anchor.offset !== 0 || $inCode()) return false;
  const node = s.anchor.getNode();
  const block = $blockOf(node);
  return block !== null && (node.is(block) || block.getFirstDescendant()?.is(node) === true);
}

function $apply(editor: LexicalEditor, id: FormatId): void {
  const s = $getSelection();
  const text: Partial<Record<FormatId, TextFormatType>> = { bold: "bold", italic: "italic", strike: "strikethrough", code: "code" };
  if (text[id]) {
    if (!$inCode()) editor.dispatchCommand(FORMAT_TEXT_COMMAND, text[id]);
    return;
  }
  if (!$isRangeSelection(s)) return;
  const on = $state().formats.has(id);
  if (id === "ul" || id === "ol" || id === "check") {
    if (on) editor.dispatchCommand(REMOVE_LIST_COMMAND, undefined);
    else {
      if ($inCode()) $setBlocksType(s, () => $createParagraphNode());
      editor.dispatchCommand({ ul: INSERT_UNORDERED_LIST_COMMAND, ol: INSERT_ORDERED_LIST_COMMAND, check: INSERT_CHECK_LIST_COMMAND }[id], undefined);
    }
  } else if (id === "divider") $putDivider($blockOf(s.anchor.getNode()));
  else if (id === "codeblock" && !on && !s.isCollapsed()) {
    const words = s.getTextContent().replace(/\n\n/g, "\n");
    const code = $createCodeNode();
    s.insertNodes([code]);
    code.clear();
    code.selectStart().insertRawText(words);
  } else
    $setBlocksType(s, () =>
      on ? $createParagraphNode() : id === "quote" ? $createQuoteNode() : id === "codeblock" ? $createCodeNode() : $createHeadingNode(HEADING_TAGS[id === "h1" ? 1 : 2])
    );
}

/** The block of the text a node is in. */
function $topOf(node: LexicalNode): LexicalNode {
  let top = node;
  while (top.getParent()?.getParent()) top = top.getParentOrThrow();
  return top;
}

function $pick(node: LexicalNode): void {
  const s = $createNodeSelection();
  s.add(node.getKey());
  $setSelection(s);
}

/** The one block that is selected as a whole. */
function $picked(): LexicalNode | null {
  const s = $getSelection();
  const nodes = $isNodeSelection(s) ? s.getNodes() : [];
  return nodes.length === 1 && ($isFileNode(nodes[0]) || $isDividerNode(nodes[0])) ? nodes[0] : null;
}

/** To the block before or after: into its words, or onto it. There is always a line to stand on. */
function $step(from: LexicalNode, by: 1 | -1): void {
  let to = by > 0 ? from.getNextSibling() : from.getPreviousSibling();
  if (!to) {
    to = $createParagraphNode();
    if (by > 0) from.insertAfter(to);
    else from.insertBefore(to);
  }
  if (!$isElementNode(to)) $pick(to);
  else if (by > 0) to.selectStart();
  else to.selectEnd();
}

/** FEAT-31: where files go: after the line the caret is on (in its place when it is empty), or after the block `at`. */
function $putFiles(files: readonly { id: string; name: string }[], at: number | null): void {
  const nodes = files.map((f) => $createFileNode({ id: f.id, alt: f.name, small: false }));
  if (!nodes.length) return;
  const root = $getRoot();
  const s = $getSelection();
  const on = at !== null ? null : $isRangeSelection(s) ? $topOf(s.anchor.getNode()) : ($picked() ?? root.getLastChild());
  let after: LexicalNode | null = at !== null ? (at < 0 ? null : root.getChildAtIndex(Math.min(at, root.getChildrenSize() - 1))) : on;
  const instead = on && $isElementNode(on) && on.getType() === "paragraph" && on.getTextContent().trim() === "" ? on : null;
  for (const n of nodes) {
    if (after) after.insertAfter(n);
    else if (root.getFirstChild()) root.getFirstChildOrThrow().insertBefore(n);
    else root.append(n);
    after = n;
  }
  const last = nodes[nodes.length - 1];
  let next = last.getNextSibling();
  if (!next || !$isElementNode(next)) {
    next = $createParagraphNode();
    last.insertAfter(next);
  }
  instead?.remove();
  (next as ElementNode).selectStart();
}

/** After the line, or in its place when it is empty; the caret goes to the line under it. */
function $putDivider(block: ElementNode | null): void {
  if (!block) return;
  const top = $topOf(block);
  const divider = $createDividerNode();
  if (block.getTextContent().trim() === "" && top.is(block)) top.replace(divider);
  else top.insertAfter(divider);
  let next = divider.getNextSibling();
  if (!next || $isDividerNode(next)) {
    next = $createParagraphNode();
    divider.insertAfter(next);
  }
  next.selectStart();
}

/** "# " at the start of a paragraph, as a step of its own, so one undo gives the characters back. */
function typedShortcut(editor: LexicalEditor, key: NodeKey, offset: number): void {
  editor.update(
    () => {
      const node = $getNodeByKey(key);
      const s = $getSelection();
      if (!$isTextNode(node) || !$isRangeSelection(s) || !s.isCollapsed() || node.getPreviousSibling()) return;
      const block = node.getParent();
      const hit = lineShortcut(node.getTextContent().slice(0, offset));
      if (!hit || !$isElementNode(block)) return;
      const inItem = $isListItemNode(block);
      // In a list only "[] " means something: a list of one bullet becomes a checklist.
      if (block.getType() !== "paragraph" && !(inItem && hit.id === "check" && $kindOf(block) !== "check" && block.getParent()?.getChildrenSize() === 1)) return;
      const rest = node.getTextContent().slice(offset);
      if (rest) node.setTextContent(rest);
      else node.remove();
      if (rest) node.select(0, 0);
      else block.select(0, 0);
      if (hit.id === "divider") $putDivider(block);
      else $apply(editor, hit.id);
      const at = $getSelection();
      const item = $isRangeSelection(at) ? $blockOf(at.anchor.getNode()) : null;
      if ($isListItemNode(item)) {
        if (hit.checked) item.setChecked(true);
        const list = item.getParent();
        if (hit.start !== undefined && $isListNode(list) && list.getChildrenSize() === 1) list.setStart(hit.start);
      }
    },
    { tag: HISTORY_PUSH_TAG }
  );
}

const onlyWords = (text: string): Block[] =>
  text
    .replace(/\r\n?/g, "\n")
    .replace(/\n+$/, "")
    .split("\n")
    .map((t) => ({ type: "p", runs: t ? [{ text: t, marks: 0 }] : [] }));

function $insertBlocks(blocks: readonly Block[]): void {
  const s = $getSelection();
  if ($isRangeSelection(s) && $inCode()) {
    s.insertRawText(blocks.map((b) => (b.type === "code" ? b.text : b.type === "hr" ? "---" : b.type === "file" ? b.alt : b.runs.map((r) => r.text).join(""))).join("\n"));
    return;
  }
  const { nodes } = $blockNodes(blocks);
  // One line goes into the line the caret is on.
  if (nodes.length === 1 && blocks[0].type === "p" && $isElementNode(nodes[0])) $insertNodes(nodes[0].getChildren());
  else $insertNodes(nodes);
}

/** The gap between two blocks nearest to `y`: after which block (-1: before all), and how far down the text it is. */
function gapAt(root: HTMLElement, y: number): { at: number; top: number } {
  const from = root.getBoundingClientRect().top;
  const boxes = [...root.children].map((el) => el.getBoundingClientRect());
  const at = boxes.filter((b) => y > b.top + b.height / 2).length - 1;
  const above = boxes[at];
  const below = boxes[at + 1];
  return { at, top: (above && below ? (above.bottom + below.top) / 2 : above ? above.bottom + 2 : below ? below.top - 3 : from) - from };
}

/** Is the caret on the last (or first) line of its block? */
function onEdgeLine(block: HTMLElement | null, by: 1 | -1): boolean {
  const s = window.getSelection();
  if (!block || !s?.rangeCount) return false;
  const caret = s.getRangeAt(0).getClientRects()[0];
  // An empty line has no box of its own.
  if (!caret) return true;
  const box = block.getBoundingClientRect();
  return by > 0 ? box.bottom - caret.bottom < caret.height : caret.top - box.top < caret.height;
}

export function createRichEditor(
  root: HTMLElement,
  { text, caret, max, touch, host }: { text: string; caret: { line: number; offset: number } | null; max: number; touch: boolean; host: () => RichHost }
): RichEditorCore {
  const editor = createEditor({
    namespace: NAMESPACE,
    nodes: RICH_NODES,
    theme: THEME,
    onError: (e) => {
      throw e;
    },
  });
  let length = text.length;
  let plainPaste = false;
  let pasted = "";
  let held: BaseSelection | null = null;
  const has = (e: DragEvent | ClipboardEvent, type: string) => ("clipboardData" in e ? e.clipboardData : (e as DragEvent).dataTransfer)?.types.includes(type) ?? false;
  const run = (fn: () => void, tag: string = HISTORY_PUSH_TAG) => editor.update(fn, { tag, discrete: true });

  const full = (e: InputEvent) => {
    if (!/^insert(Text|ReplacementText|CompositionText)$/.test(e.inputType) || !window.getSelection()?.isCollapsed || length + (e.data?.length ?? 0) <= max) return;
    if (e.cancelable) {
      e.preventDefault();
      e.stopImmediatePropagation();
    }
    host().onLimit();
  };
  const stop = mergeRegister(
    registerRichText(editor),
    registerList(editor),
    registerCheckList(editor, { disableTakeFocusOnClick: touch }),
    registerMarkdownShortcuts(editor, [INLINE_CODE, BOLD_ITALIC_STAR, BOLD_STAR, STRIKETHROUGH, ITALIC_STAR, LINK_TYPED]),

    editor.registerUpdateListener(({ editorState, prevEditorState, tags, dirtyElements, dirtyLeaves }) => {
      if (dirtyElements.size || dirtyLeaves.size) {
        const now = editorState.read($readText);
        if (now.length > max && now.length > length) {
          editor.setEditorState(prevEditorState, { tag: HISTORIC_TAG });
          host().onLimit();
          return;
        }
        length = now.length;
        host().onText(now);
      }
      editorState.read(() => {
        const s = $getSelection();
        // A divider is picked as a whole.
        root.querySelectorAll(".rt-hr.rt-picked").forEach((el) => el.classList.remove("rt-picked"));
        if ($isNodeSelection(s)) s.getNodes().forEach((n) => $isDividerNode(n) && editor.getElementByKey(n.getKey())?.classList.add("rt-picked"));
        const one = $picked();
        host().onPicked($isFileNode(one) ? one.getKey() : null);
        host().onSelection($state());
      });
      // One more character at the caret, and it is a space: the line may just have become something.
      if (tags.has(HISTORIC_TAG) || tags.has(PASTE_TAG) || !dirtyLeaves.size || editor.isComposing()) return;
      const typed = editorState.read(() => {
        const s = $getSelection();
        if (!$isRangeSelection(s) || !s.isCollapsed() || s.anchor.type !== "text") return null;
        const node = s.anchor.getNode();
        const value = node.getTextContent();
        return value[s.anchor.offset - 1] === " " ? { key: node.getKey(), offset: s.anchor.offset, size: value.length } : null;
      });
      const before = typed && prevEditorState.read(() => $getNodeByKey(typed.key)?.getTextContentSize());
      if (typed && before === typed.size - 1 && typed.offset <= 7) typedShortcut(editor, typed.key, typed.offset);
    }),

    // FEAT-31: React draws what is in a file's block.
    editor.registerDecoratorListener<FileInText | null>((all) =>
      host().onFileNodes(
        Object.entries(all).flatMap(([key, file]) => {
          const el = file && editor.getElementByKey(key);
          return el ? [{ key, file, el }] : [];
        })
      )
    ),
    editor.registerNodeTransform(FileNode, (n) => {
      if (!host().knows(n.getFile().id)) n.remove();
    }),

    registerHistory(editor, createEmptyHistoryState(), 400),
    // Typing is put in by the browser itself, so at the limit it is stopped before that.
    editor.registerRootListener((el, old) => {
      old?.removeEventListener("beforeinput", full, true);
      el?.addEventListener("beforeinput", full, true);
    }),

    editor.registerCommand(
      KEY_DOWN_COMMAND,
      (e) => {
        const stopIt = () => {
          e.preventDefault();
          // Ctrl+K and others mean something else to the page.
          e.stopPropagation();
          return true;
        };
        const mod = e.ctrlKey || e.metaKey;
        plainPaste = mod && e.shiftKey && e.key.toLowerCase() === "v";
        const id = formatOfKey(e);
        if (id === "link") host().onLink();
        else if (id) $apply(editor, id);
        if (id) return stopIt();
        if (mod && !e.altKey && e.key.toLowerCase() === "u") {
          if (e.shiftKey) host().onAddFile();
          return stopIt();
        }
        if (e.altKey && e.key === "F10") {
          host().onFocusBubble();
          return stopIt();
        }
        const s = $getSelection();
        if (mod && e.key === "Enter") {
          const item = $isRangeSelection(s) ? $blockOf(s.anchor.getNode()) : null;
          if ($isListItemNode(item) && $kindOf(item) === "check") item.toggleChecked();
          return stopIt();
        }
        if (e.key === "/" && !mod && !e.altKey && $atLineStart(s)) {
          host().onSlash();
          return stopIt();
        }
        return false;
      },
      COMMAND_PRIORITY_CRITICAL
    ),
    editor.registerCommand(FORMAT_TEXT_COMMAND, (f) => !["bold", "italic", "strikethrough", "code"].includes(f), COMMAND_PRIORITY_CRITICAL),
    editor.registerCommand(
      KEY_ESCAPE_COMMAND,
      (e) => {
        e.preventDefault();
        host().onDone();
        return true;
      },
      COMMAND_PRIORITY_HIGH
    ),
    editor.registerCommand(
      KEY_TAB_COMMAND,
      (e) => {
        const s = $getSelection();
        const item = $isRangeSelection(s) ? $blockOf(s.anchor.getNode()) : null;
        // Nothing to move here: Tab goes on to the next control, as anywhere else.
        if (!$isListItemNode(item) || (e.shiftKey ? item.getIndent() === 0 : item.getIndent() >= LIST_DEPTH_MAX || !item.getPreviousSibling())) return false;
        e.preventDefault();
        return editor.dispatchCommand(e.shiftKey ? OUTDENT_CONTENT_COMMAND : INDENT_CONTENT_COMMAND, undefined);
      },
      COMMAND_PRIORITY_HIGH
    ),
    // Shift+Enter: a line break only where a line belongs to what is around it.
    editor.registerCommand(
      INSERT_LINE_BREAK_COMMAND,
      () => {
        const s = $getSelection();
        const block = $isRangeSelection(s) ? $blockOf(s.anchor.getNode()) : null;
        return $isQuoteNode(block) || $isCodeNode(block) ? false : editor.dispatchCommand(INSERT_PARAGRAPH_COMMAND, undefined);
      },
      COMMAND_PRIORITY_HIGH
    ),

    // ------------------------------------------------------------ the divider
    editor.registerCommand(
      CLICK_COMMAND,
      (e) => {
        const file = e.target instanceof Element ? e.target.closest(".rt-file") : null;
        const el = file ?? (e.target instanceof HTMLHRElement ? e.target : null);
        const node = el && $getNearestNodeFromDOMNode(el);
        if (!node) return false;
        $pick(node);
        return true;
      },
      COMMAND_PRIORITY_HIGH
    ),
    ...[KEY_BACKSPACE_COMMAND, KEY_DELETE_COMMAND].map((command) =>
      editor.registerCommand(
        command,
        (e) => {
          const s = $getSelection();
          if (!$isNodeSelection(s)) {
            // Next to a file, the first press selects it: it is never gone by accident.
            if (!$isRangeSelection(s) || !s.isCollapsed()) return false;
            const block = $blockOf(s.anchor.getNode());
            const by = command === KEY_BACKSPACE_COMMAND ? -1 : 1;
            if (!block || !$isElementNode($topOf(block)) || !$topOf(block).is(block)) return false;
            const edge = by < 0 ? $atLineStart(s) : block.getTextContentSize() === 0 || (s.anchor.offset === s.anchor.getNode().getTextContentSize() && block.getLastDescendant()?.is(s.anchor.getNode()) === true);
            const near = by < 0 ? block.getPreviousSibling() : block.getNextSibling();
            if (!edge || !$isFileNode(near)) return false;
            e.preventDefault();
            $pick(near);
            return true;
          }
          const file = $picked();
          if ($isFileNode(file)) {
            e.preventDefault();
            host().onRemoveFile(file.getFile().id);
            return true;
          }
          const picked = s.getNodes().filter($isDividerNode);
          if (!picked.length) return false;
          e.preventDefault();
          for (const n of picked) {
            const next = n.getNextSibling() ?? n.getPreviousSibling();
            n.remove();
            if ($isElementNode(next)) next.selectStart();
          }
          return true;
        },
        COMMAND_PRIORITY_HIGH
      )
    ),

    // ----------------------------------------------------- onto a file and off it
    ...([[KEY_ARROW_DOWN_COMMAND, 1], [KEY_ARROW_UP_COMMAND, -1]] as const).map(([command, by]) =>
      editor.registerCommand(
        command,
        (e) => {
          if (e.shiftKey || e.ctrlKey || e.metaKey || e.altKey) return false;
          const on = $picked();
          if (!on) {
            const s = $getSelection();
            if (!$isRangeSelection(s) || !s.isCollapsed()) return false;
            const top = $topOf(s.anchor.getNode());
            const near = by > 0 ? top.getNextSibling() : top.getPreviousSibling();
            if (!$isFileNode(near) || !onEdgeLine(editor.getElementByKey(top.getKey()), by)) return false;
            e.preventDefault();
            $pick(near);
            return true;
          }
          e.preventDefault();
          $step(on, by);
          return true;
        },
        COMMAND_PRIORITY_HIGH
      )
    ),
    editor.registerCommand(
      KEY_ENTER_COMMAND,
      (e) => {
        const on = $picked();
        if (!on || e?.ctrlKey || e?.metaKey) return false;
        e?.preventDefault();
        if ($isFileNode(on)) host().onOpenFile(on.getFile().id);
        else $step(on, 1);
        return true;
      },
      COMMAND_PRIORITY_HIGH
    ),

    // --------------------------------------------------------------- pasting
    editor.registerCommand(
      PASTE_COMMAND,
      (e) => {
        const data = "clipboardData" in e ? (e as ClipboardEvent).clipboardData : null;
        if (!data) return false;
        const plain = plainPaste;
        plainPaste = false;
        const words = data.getData("text/plain");
        const html = data.getData("text/html");
        // A picture copied from a page also brings its address as HTML.
        if (data.files.length && !words) {
          e.preventDefault();
          host().onFiles([...data.files], null);
          return true;
        }
        if (!words && !html) return false;
        const s = $getSelection();
        if (!plain && isUrl(words) && $isRangeSelection(s) && !s.isCollapsed() && !$inCode()) {
          e.preventDefault();
          $toggleLink(safeHref(words));
          return true;
        }
        // From this editor: as it was.
        if (!plain && !$inCode() && data.getData("application/x-lexical-editor").includes(`"${NAMESPACE}"`)) return false;
        e.preventDefault();
        $addUpdateTag(HISTORY_PUSH_TAG);
        $addUpdateTag(PASTE_TAG);
        const page = html && !plain ? htmlToRich(new DOMParser().parseFromString(html, "text/html").body as unknown as HtmlNode) : null;
        const blocks = plain || $inCode() ? onlyWords(words || "") : page?.blocks.length ? page.blocks : parseRich(words);
        if (blocks.length) $insertBlocks(blocks);
        pasted = words || writeRich(blocks);
        if (page?.images && !blocks.length) host().onPasted("image");
        else if (!plain && !$inCode() && hasFormats(blocks)) host().onPasted("formats");
        else if (page?.images) host().onPasted("image");
        return true;
      },
      COMMAND_PRIORITY_HIGH
    ),
    editor.registerCommand(
      DRAGOVER_COMMAND,
      (e) => {
        if (!has(e, "Files")) return false;
        e.preventDefault();
        if (e.dataTransfer) e.dataTransfer.dropEffect = "copy";
        const { top } = gapAt(root, e.clientY);
        host().onDropLine({ top, count: [...(e.dataTransfer?.items ?? [])].filter((i) => i.kind === "file").length || 1 });
        return true;
      },
      COMMAND_PRIORITY_HIGH
    ),
    editor.registerCommand(
      DROP_COMMAND,
      (e) => {
        if (!has(e, "Files")) return false;
        e.preventDefault();
        host().onDropLine(null);
        host().onFiles([...(e.dataTransfer?.files ?? [])], gapAt(root, e.clientY).at);
        return true;
      },
      COMMAND_PRIORITY_HIGH
    )
  );

  editor.setRootElement(root);
  editor.update(() => $placeCaret($load(text), caret), { discrete: true, tag: HISTORY_MERGE_TAG });
  editor.focus();

  const back = () => {
    if (held) $setSelection(held.clone());
    held = null;
  };
  return {
    editor,
    apply: (id) => {
      run(() => {
        back();
        $apply(editor, id);
      });
      editor.focus();
    },
    hold: () => {
      held = editor.getEditorState().read(() => $getSelection()?.clone() ?? null);
    },
    focus: () => {
      run(back, HISTORY_MERGE_TAG);
      editor.focus();
    },
    setLink: (url) => {
      run(() => {
        back();
        const s = $getSelection();
        if (!$isRangeSelection(s)) return;
        // No words selected: the address is its own words.
        if (url && s.isCollapsed() && !$linkAt(s.anchor.getNode())) s.insertNodes([$createLinkNode(url).append($createTextNode(url.replace(/^mailto:/, "")))]);
        else $toggleLink(url);
      });
      editor.focus();
    },
    type: (t) => {
      run(() => {
        back();
        const s = $getSelection();
        if ($isRangeSelection(s)) s.insertText(t);
      });
      editor.focus();
    },
    pastePlain: () => {
      editor.dispatchCommand(UNDO_COMMAND, undefined);
      run(() => {
        $addUpdateTag(PASTE_TAG);
        $insertBlocks(onlyWords(pasted));
      });
      editor.focus();
    },
    selectedChecks: () =>
      editor.getEditorState().read(() => {
        const s = $getSelection();
        const { blocks, keys } = $readBlocks();
        const picked = new Set($isRangeSelection(s) ? $selectedBlocks(s).map((b) => b.getKey()) : []);
        const now = writeRich(blocks);
        const lines = parseRich(now).flatMap((b, i) => (picked.has(keys[i]) && b.type === "li" && b.kind === "check" ? [b.line!] : []));
        return { text: now, lines };
      }),
    insertFiles: (files, at = null) => {
      run(() => {
        back();
        $putFiles(files, at);
      });
      editor.focus();
    },
    setFile: (key, by) =>
      run(() => {
        const n = $getNodeByKey(key);
        if ($isFileNode(n)) n.setFile(by);
      }),
    takeOut: (id) => {
      const taken: { file: FileInText; before: NodeKey | null }[] = [];
      run(() => {
        for (const n of $getRoot().getChildren()) {
          if (!$isFileNode(n) || n.getFile().id !== id) continue;
          taken.push({ file: n.getFile(), before: n.getPreviousSibling()?.getKey() ?? null });
          const on = n.getNextSibling() ?? n.getPreviousSibling();
          const selected = n.isSelected();
          n.remove();
          if (selected && $isElementNode(on)) on.selectStart();
          else if (selected && on) $pick(on);
        }
        if (!$isElementNode($getRoot().getLastChild())) $getRoot().append($createParagraphNode());
        if (!$getSelection()) $getRoot().selectEnd();
      });
      return () =>
        run(() => {
          for (const { file, before } of taken) {
            const prev = before && $getNodeByKey(before);
            const node = $createFileNode(file);
            const first = $getRoot().getFirstChild();
            if (prev && prev.isAttached()) prev.insertAfter(node);
            else if (first) first.insertBefore(node);
            else $getRoot().append(node);
          }
        });
    },
    pick: (id) => {
      editor.update(
        () => {
          const n = $getRoot().getChildren().find((c) => $isFileNode(c) && c.getFile().id === id);
          if (n) $pick(n);
        },
        { discrete: true, tag: HISTORY_MERGE_TAG }
      );
      root.focus({ preventScroll: true });
    },
    destroy: () => {
      stop();
      editor.setRootElement(null);
    },
  };
}

