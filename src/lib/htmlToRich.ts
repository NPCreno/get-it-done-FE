import { BOLD, CODE, ITALIC, STRIKE, safeHref, writeRich, type Block, type ListKind, type Run } from "./richText";

/**
 * FEAT-30: what was copied from a page (Notion, Google Docs, Word, a website) as a description's blocks. Formats the
 * editor doesn't have are dropped and their words kept; a table becomes one line per row; pictures are counted only.
 */

/** The part of a DOM node this reads, so it is tested without a browser. */
export interface HtmlNode {
  nodeType: number;
  nodeName: string;
  nodeValue: string | null;
  childNodes: ArrayLike<HtmlNode>;
  getAttribute?: (name: string) => string | null;
}

const SKIP = new Set(["SCRIPT", "STYLE", "HEAD", "TITLE", "META", "LINK", "TEMPLATE", "NOSCRIPT", "SVG", "BUTTON", "SELECT", "TEXTAREA"]);
const BLOCKS = new Set(
  "ADDRESS ARTICLE ASIDE BLOCKQUOTE BODY CENTER DD DETAILS DIV DL DT FIELDSET FIGCAPTION FIGURE FOOTER FORM H1 H2 H3 H4 H5 H6 HEADER HR HTML LI MAIN NAV OL P PRE SECTION SUMMARY TABLE TBODY TFOOT THEAD TR UL".split(" ")
);
const MAX_DEPTH = 200;

interface State {
  marks: number;
  href?: string;
}

interface Item {
  kind: ListKind;
  depth: number;
  checked: boolean;
  start: number;
}

export function htmlToRich(root: HtmlNode): { blocks: Block[]; images: number } {
  const blocks: Block[] = [];
  let images = 0;
  let line: Run[] = [];
  let item: Item | null = null;
  let quoted = 0;
  let heading = 0;

  const attr = (n: HtmlNode, name: string) => n.getAttribute?.(name) ?? "";
  const kids = (n: HtmlNode) => Array.from(n.childNodes);

  const add = (text: string, s: State) => {
    if (!text) return;
    line.push(s.href === undefined ? { text, marks: s.marks } : { text, marks: s.marks, href: s.href });
  };

  /** Ends the line being read. Spaces at its ends are the page's, not the writer's. */
  const flush = () => {
    const runs = line;
    line = [];
    while (runs.length && !runs[0].text.trimStart()) runs.shift();
    while (runs.length && !runs[runs.length - 1].text.trimEnd()) runs.pop();
    if (!runs.length) return;
    runs[0] = { ...runs[0], text: runs[0].text.trimStart() };
    const last = runs.length - 1;
    runs[last] = { ...runs[last], text: runs[last].text.trimEnd() };
    if (item) {
      // "[x] " written out in an item (Notion's and GitHub's plain copies) is its box.
      const box = item.kind === "ul" ? /^\[([ xX]?)\]\s+/.exec(runs[0].text) : null;
      if (box) runs[0] = { ...runs[0], text: runs[0].text.slice(box[0].length) };
      blocks.push({ type: "li", ...item, ...(box ? { kind: "check", checked: /x/i.test(box[1]) } : {}), runs });
      item = null;
    } else if (heading) blocks.push({ type: "h", level: heading as 1 | 2, runs });
    else if (quoted) blocks.push({ type: "quote", runs });
    else blocks.push({ type: "p", runs });
  };

  const marksOf = (n: HtmlNode, s: State): State => {
    let { marks, href } = s;
    const style = attr(n, "style").toLowerCase();
    const weight = /font-weight:\s*(bold|normal|\d+)/.exec(style)?.[1];
    switch (n.nodeName) {
      case "B":
      case "STRONG":
        marks |= BOLD;
        break;
      case "I":
      case "EM":
        marks |= ITALIC;
        break;
      case "S":
      case "DEL":
      case "STRIKE":
        marks |= STRIKE;
        break;
      case "CODE":
      case "KBD":
      case "SAMP":
      case "TT":
        marks |= CODE;
        break;
      case "A":
        href = safeHref(attr(n, "href")) ?? href;
        break;
    }
    // Google Docs wraps the whole copy in <b style="font-weight:normal"> and says bold in styles.
    if (weight) marks = weight === "bold" || Number(weight) >= 600 ? marks | BOLD : marks & ~BOLD;
    if (/font-style:\s*italic/.test(style)) marks |= ITALIC;
    if (/text-decoration[^;]*line-through/.test(style)) marks |= STRIKE;
    return href === undefined ? { marks } : { marks, href };
  };

  const textIn = (n: HtmlNode): string => (n.nodeType === 3 ? (n.nodeValue ?? "") : n.nodeName === "BR" ? "\n" : kids(n).map(textIn).join(""));
  const isBox = (n: HtmlNode) => n.nodeName === "INPUT" && attr(n, "type").toLowerCase() === "checkbox";
  const ticked = (n: HtmlNode) => n.getAttribute?.("checked") != null || attr(n, "aria-checked") === "true";
  /** An item's own box: an input, or a marked-up square, before any nested list. */
  const boxIn = (n: HtmlNode, depth = 0): HtmlNode | null => {
    for (const k of kids(n)) {
      if (isBox(k) || attr(k, "role") === "checkbox") return k;
      if (k.nodeType !== 1 || k.nodeName === "UL" || k.nodeName === "OL" || depth > 4) continue;
      const box = boxIn(k, depth + 1);
      if (box) return box;
    }
    return null;
  };

  const list = (n: HtmlNode, s: State, level: number, depth: number) => {
    let n1 = Number(attr(n, "start")) || 1;
    for (const k of kids(n)) {
      if (k.nodeName === "UL" || k.nodeName === "OL") list(k, s, level + 1, depth + 1);
      else if (k.nodeName === "LI") {
        flush();
        const box = attr(k, "role") === "checkbox" ? k : boxIn(k);
        item = { kind: box ? "check" : n.nodeName === "OL" ? "ol" : "ul", depth: level, checked: box ? ticked(box) : false, start: n1++ };
        walk(k, s, depth + 1, level);
        flush();
        item = null;
      } else walk(k, s, depth + 1, level);
    }
  };

  const walk = (n: HtmlNode, s: State, depth: number, level = -1): void => {
    if (depth > MAX_DEPTH) return;
    for (const k of kids(n)) {
      if (k.nodeType === 3) {
        add((k.nodeValue ?? "").replace(/[ \t\r\n\f]+/g, " ").replace(/\u00a0/g, " "), s);
        continue;
      }
      if (k.nodeType !== 1 || SKIP.has(k.nodeName.toUpperCase())) continue;
      const name = k.nodeName;
      if (name === "IMG" || name === "PICTURE" || name === "VIDEO" || name === "CANVAS") {
        if (!/^(emoji|checkbox)/i.test(attr(k, "class"))) images++;
      } else if (name === "BR") flush();
      else if (name === "HR") {
        flush();
        blocks.push({ type: "hr" });
      } else if (name === "UL" || name === "OL") {
        flush();
        list(k, s, level + 1, depth + 1);
      } else if (name === "PRE") {
        flush();
        const text = textIn(k).replace(/\u00a0/g, " ").replace(/^\n|\n+$/g, "");
        if (text) blocks.push({ type: "code", text });
      } else if (name === "TABLE") {
        flush();
        table(k, s, depth + 1);
      } else if (/^H[1-6]$/.test(name)) {
        flush();
        const was = heading;
        heading = Number(name[1]);
        walk(k, { ...marksOf(k, s), marks: s.marks & ~BOLD }, depth + 1, level);
        flush();
        heading = was;
      } else if (name === "BLOCKQUOTE") {
        flush();
        quoted++;
        walk(k, marksOf(k, s), depth + 1, level);
        flush();
        quoted--;
      } else if (BLOCKS.has(name)) {
        // The first block of an item is the item itself.
        if (!item) flush();
        walk(k, marksOf(k, s), depth + 1, level);
        if (!item || line.some((r) => r.text.trim())) flush();
      } else walk(k, marksOf(k, s), depth + 1, level);
    }
  };

  const table = (n: HtmlNode, s: State, depth: number) => {
    for (const k of kids(n)) {
      if (k.nodeType !== 1) continue;
      if (k.nodeName !== "TR") {
        table(k, s, depth);
        continue;
      }
      const cells = kids(k).filter((c) => c.nodeName === "TD" || c.nodeName === "TH");
      cells.forEach((c, i) => {
        if (i) add(" | ", { marks: 0 });
        add(textIn(c).replace(/\s+/g, " ").trim(), { marks: 0 });
      });
      flush();
    }
  };

  walk(root, { marks: 0 }, 0);
  flush();

  // The largest heading there is a Heading, every other a Small heading; headings carry no bold of their own.
  const top = Math.min(...blocks.map((b) => (b.type === "h" ? b.level : 9)));
  const out = blocks.map((b): Block => (b.type === "h" ? { ...b, level: b.level === top ? 1 : 2, runs: b.runs.map((r) => ({ ...r, marks: r.marks & ~BOLD })) } : b));
  return { blocks: out, images };
}

const isPlain = (b: Block) => b.type === "p" && b.runs.every((r) => r.marks === 0 && r.href === undefined);
/** Whether any of it is more than lines of text. */
export const hasFormats = (blocks: readonly Block[]) => !blocks.every(isPlain);
export const richMarkdown = (blocks: readonly Block[]) => writeRich(blocks);
