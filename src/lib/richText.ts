import { FILE_LINE, readFileLine, writeFileLine } from "./fileLine";

/**
 * FEAT-30: the Markdown a description is stored as, read into blocks and written back. Only the 13 formats of the
 * design exist here; anything else is plain text, and one newline is a new line, so an old plain description reads
 * as it always did. Pure: no DOM, no editor.
 */
export const BOLD = 1;
export const ITALIC = 2;
export const STRIKE = 4;
export const CODE = 8;

export interface Run {
  text: string;
  /** BOLD | ITALIC | STRIKE | CODE */
  marks: number;
  href?: string;
}
export type ListKind = "ul" | "ol" | "check";
export type Block = (
  | { type: "p"; runs: Run[] }
  | { type: "quote"; runs: Run[] }
  | { type: "h"; level: 1 | 2; runs: Run[] }
  | { type: "li"; kind: ListKind; depth: number; checked: boolean; start: number; runs: Run[] }
  | { type: "code"; text: string }
  | { type: "hr" }
  /** FEAT-31: a file of the task; `alt` is its words, its name to begin with. */
  | { type: "file"; id: string; alt: string; small: boolean }
) & {
  /** The line it starts on in the text (for a tick while reading). */
  line?: number;
};
export type ListBlock = Extract<Block, { type: "li" }>;

// -------------------------------------------------------------------- links

/** The address as it may be opened, or null. `www.x.com` gets https; scripts and the like never pass. */
export function safeHref(raw: string): string | null {
  const url = raw.trim();
  const full = /^www\./i.test(url) ? `https://${url}` : /^[^\s@:/]+@[^\s@/]+\.[^\s@/]+$/.test(url) ? `mailto:${url}` : url;
  if (!/^(https?:\/\/[^\s/]|mailto:[^\s])/i.test(full) || /\s/.test(full)) return null;
  return full.replace(/\(/g, "%28").replace(/\)/g, "%29").replace(/</g, "%3C").replace(/>/g, "%3E");
}

/** A whole address typed or pasted on its own. */
export const isUrl = (s: string) => /^(https?:\/\/|www\.)\S+$/i.test(s.trim()) && safeHref(s) !== null;

/** The bare address starting at `i`, without the punctuation that ends the sentence. */
function bareUrl(s: string, i: number): string | null {
  if (s[i] !== "h" || (i > 0 && /\w/.test(s[i - 1]))) return null;
  const at = /https?:\/\/(?:(?!\*\*|~~)[^\s<>[\]\\`])+/y;
  at.lastIndex = i;
  let url = at.exec(s)?.[0] ?? "";
  for (;;) {
    const last = url.slice(-1);
    const open = last === ")" ? url.split("(").length < url.split(")").length : /[.,;:!?'"*~\]`]/.test(last);
    if (!last || !open) break;
    url = url.slice(0, -1);
  }
  return /^https?:\/\/[^\s/]/.test(url) ? url : null;
}

// ------------------------------------------------------------------- inline

/** What a backslash can take the meaning from. */
const SPECIAL = /[*`~[\]#>.)-]/;
const space = (c: string | undefined) => c === undefined || /\s/.test(c);

function add(runs: Run[], text: string, marks: number, href: string | undefined): void {
  if (!text) return;
  const last = runs[runs.length - 1];
  if (last && last.marks === marks && last.href === href) last.text += text;
  else runs.push(href === undefined ? { text, marks } : { text, marks, href });
}

const starBits = (n: number) => (n === 1 ? ITALIC : n === 2 ? BOLD : n === 3 ? BOLD | ITALIC : 0);

/** The last place each mark could end: a marker after it has nothing to close it, so it is plain text. */
function lastEnds(s: string): Map<number, number> {
  const ends = new Map<number, number>();
  for (const m of s.matchAll(/\*+|~~/g)) {
    if (space(s[m.index - 1])) continue;
    const bits = m[0] === "~~" ? STRIKE : starBits(m[0].length);
    for (const b of [BOLD, ITALIC, STRIKE]) if (bits & b) ends.set(b, m.index);
  }
  return ends;
}

/** One pass. Resolves to the runs, or to the markers that opened something nothing closed. */
function scan(s: string, plain: ReadonlySet<number>, ends: Map<number, number>): Run[] | number[] {
  const runs: Run[] = [];
  const opened = new Map<number, number>();
  let marks = 0;
  let href: string | undefined;
  let linkEnd = -1;
  let linkSkip = 0;
  let i = 0;
  while (i < s.length) {
    if (i === linkEnd) {
      href = undefined;
      i += linkSkip;
      linkEnd = -1;
      continue;
    }
    const c = s[i];
    if (c === "\\") {
      let k = 1;
      while (s[i + k] === "\\") k++;
      const next = s[i + k];
      if (next !== undefined && SPECIAL.test(next)) {
        add(runs, "\\".repeat(k >> 1) + (k % 2 ? next : ""), marks, href);
        i += k + (k % 2);
      } else {
        add(runs, "\\".repeat(k), marks, href);
        i += k;
      }
      continue;
    }
    if (c === "`") {
      let n = 1;
      while (s[i + n] === "`") n++;
      const fence = "`".repeat(n);
      let end = s.indexOf(fence, i + n);
      while (end !== -1 && s[end + n] === "`") {
        let skip = end;
        while (s[skip] === "`") skip++;
        end = s.indexOf(fence, skip);
      }
      const limit = linkEnd === -1 ? s.length : linkEnd;
      if (end !== -1 && end + n <= limit && end > i + n) {
        let text = s.slice(i + n, end);
        if (text.includes("`") && text.startsWith(" ") && text.endsWith(" ")) text = text.slice(1, -1);
        add(runs, text, marks | CODE, href);
        i = end + n;
      } else {
        add(runs, fence, marks, href);
        i += n;
      }
      continue;
    }
    if (c === "[" && linkEnd === -1) {
      let j = i + 1;
      while (j < s.length && s[j] !== "]" && s[j] !== "[") j += s[j] === "\\" ? 2 : 1;
      const tail = /\]\(([^\s()]+)\)/y;
      tail.lastIndex = j;
      const m = j > i + 1 ? tail.exec(s) : null;
      const to = m && safeHref(m[1]);
      if (m && to) {
        href = to;
        linkEnd = j;
        linkSkip = m[0].length;
        i++;
        continue;
      }
    }
    if (c === "h" && linkEnd === -1) {
      const url = bareUrl(s, i);
      if (url) {
        add(runs, url, marks, url);
        i += url.length;
        continue;
      }
    }
    if (c === "*" || (c === "~" && s[i + 1] === "~")) {
      let n = 1;
      while (s[i + n] === c) n++;
      const bits = c === "*" ? starBits(n) : n === 2 ? STRIKE : 0;
      const close = bits & marks;
      const open = bits & ~marks;
      const canOpen = !space(s[i + n]) && [BOLD, ITALIC, STRIKE].every((b) => !(open & b) || (ends.get(b) ?? -1) > i);
      if (bits && !plain.has(i) && (!close || !space(s[i - 1])) && (!open || canOpen)) {
        for (const b of [BOLD, ITALIC, STRIKE]) {
          if (open & b) opened.set(b, i);
          if (close & b) opened.delete(b);
        }
        marks ^= bits;
      } else add(runs, c.repeat(n), marks, href);
      i += n;
      continue;
    }
    add(runs, c, marks, href);
    i++;
  }
  return opened.size ? [...new Set(opened.values())] : runs;
}

const isRuns = (r: Run[] | number[]): r is Run[] => typeof r[0] !== "number";
/** More unclosed markers than this on one line is not formatting. */
const MAX_PASSES = 40;

export function parseInline(s: string): Run[] {
  const plain = new Set<number>();
  const ends = lastEnds(s);
  for (let pass = 0; pass < MAX_PASSES; pass++) {
    const r = scan(s, plain, ends);
    if (isRuns(r)) return r;
    r.forEach((at) => plain.add(at));
  }
  return s ? [{ text: s, marks: 0 }] : [];
}

/** The same runs with no mark on the spaces at its ends ("**bold **" can't be written) and equal neighbours joined. */
function tidy(runs: readonly Run[]): Run[] {
  const chars = runs.flatMap((r) => r.text.split("").map((ch) => ({ ch, marks: r.marks, href: r.href })));
  for (const b of [BOLD, ITALIC, STRIKE])
    for (let i = 0; i < chars.length; ) {
      if (!(chars[i].marks & b)) {
        i++;
        continue;
      }
      let end = i;
      while (end < chars.length && chars[end].marks & b) end++;
      for (let k = i; k < end && space(chars[k].ch); k++) chars[k].marks &= ~b;
      for (let k = end - 1; k >= i && space(chars[k].ch); k--) chars[k].marks &= ~b;
      i = end;
    }
  const out: Run[] = [];
  for (const c of chars) add(out, c.ch, c.marks, c.href);
  return out;
}

const STARS = (bits: number) => "*".repeat((bits & ITALIC ? 1 : 0) + (bits & BOLD ? 2 : 0));

/** `tight`: a mark that starts inside a link also ends inside it. */
function write(runs: readonly Run[], escape: boolean, tight = true): string {
  let out = "";
  let marks = 0;
  const turn = (to: number) => {
    const diff = marks ^ to;
    out += STARS(diff) + (diff & STRIKE ? "~~" : "");
    marks = to;
  };
  const literal = (text: string, more: boolean) => {
    if (!escape) return text;
    return text.replace(/\\+(?=([\s\S]?))|[*`~[\]]/g, (m, next: string | undefined) => {
      if (m[0] !== "\\") return `\\${m}`;
      return (next ? SPECIAL.test(next) : more) ? m + m : m;
    });
  };
  for (let i = 0; i < runs.length; ) {
    const { href } = runs[i];
    let end = i + 1;
    while (href !== undefined && end < runs.length && runs[end].href === href) end++;
    const bare = href !== undefined && end === i + 1 && runs[i].text === href && !(runs[i].marks & CODE) && !(escape && /[*`~[\]\\]/.test(href));
    if (href !== undefined && !bare) {
      turn(runs[i].marks & ~CODE);
      out += "[";
    }
    const around = marks;
    for (; i < end; i++) {
      const r = runs[i];
      turn(r.marks & ~CODE);
      if (r.marks & CODE) {
        const longest = Math.max(0, ...(r.text.match(/`+/g) ?? []).map((t) => t.length));
        const fence = "`".repeat(longest + 1);
        const pad = longest ? " " : "";
        out += fence + pad + r.text + pad + fence;
      } else out += bare ? r.text : literal(r.text, i + 1 < runs.length || marks !== 0 || href !== undefined);
    }
    if (href !== undefined && !bare) {
      if (tight) turn(marks & around);
      out += `](${href})`;
    }
  }
  turn(0);
  return out;
}

/** An address that reads as a link by itself is the same with or without one. */
const key = (runs: readonly Run[]) => {
  const flat: Run[] = [];
  for (const r of runs) for (const p of r.href === undefined && !(r.marks & CODE) ? urlParts(r) : [r]) add(flat, p.text, p.marks, p.href);
  return JSON.stringify(flat.map((r) => [r.text, r.marks, r.href ?? ""]));
};
function urlParts(r: Run): Run[] {
  const out: Run[] = [];
  let from = 0;
  for (let i = 0; i < r.text.length; i++) {
    const url = bareUrl(r.text, i);
    if (!url) continue;
    add(out, r.text.slice(from, i), r.marks, undefined);
    add(out, url, r.marks, url);
    from = i + url.length;
    i = from - 1;
  }
  add(out, r.text.slice(from), r.marks, undefined);
  return out;
}

/** The plainest text that reads back as these runs. */
export function writeInline(given: readonly Run[]): string {
  const runs = tidy(given);
  const want = key(runs);
  for (const escape of [false, true])
    for (const tight of [true, false]) {
      const s = write(runs, escape, tight);
      if (key(parseInline(s)) === want) return s;
    }
  // Formatting that can't be written down is dropped; the words never are.
  return write([{ text: runs.map((r) => r.text).join(""), marks: 0 }], true);
}

// ------------------------------------------------------------------- blocks

const HR = /^---\s*$/;
const HEADING = /^(#{1,3}) (.*)$/;
const CHECK = /^(\s*)(?:[-*] )?\[([ xX]?)\] (.*)$/;
const BULLET = /^(\s*)[-*] (.*)$/;
const NUMBER = /^(\s*)(\d{1,4})[.)] (.*)$/;
const QUOTE = /^>(?: (.*))?$/;
const FENCE = /^(`{3,})[\w-]*\s*$/;

const widthOf = (indent: string) => indent.replace(/\t/g, "  ").length;

export function parseRich(text: string): Block[] {
  const lines = text.replace(/\r\n?/g, "\n").replace(/\n+$/, "").split("\n");
  if (lines.length === 1 && lines[0].trim() === "") return [];
  const out: Block[] = [];
  /** The indents of the list levels above this line. */
  let levels: number[] = [];
  const item = (line: number, indent: string, kind: ListKind, rest: string, checked = false, start = 1) => {
    const w = widthOf(indent);
    levels = levels.filter((l) => l < w);
    out.push({ type: "li", kind, depth: levels.length, checked, start, runs: parseInline(rest), line });
    levels.push(w);
  };
  for (let i = 0; i < lines.length; i++) {
    const s = lines[i];
    const line = i;
    const check = CHECK.exec(s);
    const bullet = check ? null : BULLET.exec(s);
    const number = check || bullet ? null : NUMBER.exec(s);
    if (check) item(line, check[1], "check", check[3], check[2].toLowerCase() === "x");
    else if (bullet) item(line, bullet[1], "ul", bullet[2]);
    else if (number) item(line, number[1], "ol", number[3], false, Number(number[2]));
    if (check || bullet || number) continue;
    levels = [];
    const file = readFileLine(s);
    if (file) {
      out.push({ type: "file", ...file, line });
      continue;
    }
    const fence = FENCE.exec(s);
    const end = fence ? lines.findIndex((l, k) => k > i && /^`+\s*$/.test(l) && l.trim().length >= fence[1].length) : -1;
    const heading = HEADING.exec(s);
    const quote = QUOTE.exec(s);
    if (end !== -1) {
      out.push({ type: "code", text: lines.slice(i + 1, end).join("\n"), line });
      i = end;
    } else if (HR.test(s)) out.push({ type: "hr", line });
    else if (heading) out.push({ type: "h", level: heading[1].length === 1 ? 1 : 2, runs: parseInline(heading[2]), line });
    else if (quote) out.push({ type: "quote", runs: parseInline(quote[1] ?? ""), line });
    else out.push({ type: "p", runs: parseInline(s), line });
  }
  return out;
}

/** A line of plain text that would read as something else: a backslash before what makes it so. */
function plainLine(s: string): string {
  const number = NUMBER.exec(s);
  if (number) return `${number[1]}${number[2]}\\${s.slice(number[1].length + number[2].length)}`;
  if ([HR, HEADING, CHECK, BULLET, QUOTE, FENCE, FILE_LINE].some((r) => r.test(s))) return s.replace(/^\s*/, "$&\\");
  return s;
}

export function writeRich(blocks: readonly Block[]): string {
  const out: string[] = [];
  /** The last item at each level of the list being written. */
  let levels: { kind: ListKind; n: number }[] = [];
  for (const b of blocks) {
    if (b.type !== "li") levels = [];
    if (b.type === "p") out.push(plainLine(writeInline(b.runs)));
    else if (b.type === "h") out.push(`${b.level === 1 ? "#" : "##"} ${writeInline(b.runs)}`);
    else if (b.type === "quote") out.push(`> ${writeInline(b.runs)}`.trimEnd());
    else if (b.type === "hr") out.push("---");
    else if (b.type === "file") out.push(writeFileLine(b));
    else if (b.type === "code") {
      const longest = Math.max(2, ...(b.text.match(/^`+\s*$/gm) ?? []).map((t) => t.trim().length));
      const fence = "`".repeat(longest + 1);
      out.push(fence, ...b.text.split("\n"), fence);
    } else {
      const depth = Math.min(b.depth, levels.length);
      const same = levels[depth]?.kind === b.kind ? levels[depth] : null;
      const n = same ? same.n + 1 : b.kind === "ol" ? b.start : 1;
      levels = [...levels.slice(0, depth), { kind: b.kind, n }];
      const mark = b.kind === "ul" ? "- " : b.kind === "ol" ? `${n}. ` : `- [${b.checked ? "x" : " "}] `;
      const rest = writeInline(b.runs);
      out.push("  ".repeat(depth) + mark + (b.kind === "ul" && /^\[[ xX]?\] /.test(rest) ? `\\${rest}` : rest));
    }
  }
  const text = out.join("\n").replace(/\n+$/, "");
  return text.trim() === "" ? "" : text;
}

// ------------------------------------------------------------------- reading

export const textOf = (runs: readonly Run[]) => runs.map((r) => r.text).join("");

/** "3 headings, checklist 1 of 3 done": what the description holds, for a screen reader. */
export function richSummary(blocks: readonly Block[]): string {
  const headings = blocks.filter((b) => b.type === "h").length;
  const checks = blocks.filter((b): b is ListBlock => b.type === "li" && b.kind === "check");
  return [
    headings ? `${headings} ${headings === 1 ? "heading" : "headings"}` : "",
    checks.length ? `checklist ${checks.filter((c) => c.checked).length} of ${checks.length} done` : "",
  ]
    .filter(Boolean)
    .join(", ");
}

/** The words without the formatting, on one line, cut at `max`. */
export function richPreview(text: string, max = 100): string {
  const words = parseRich(text.slice(0, max * 6))
    .map((b) => (b.type === "hr" || b.type === "file" ? "" : b.type === "code" ? b.text : textOf(b.runs)).trim())
    .filter(Boolean)
    .join(" · ")
    .replace(/\s+/g, " ");
  return words.length > max ? `${words.slice(0, max).trimEnd()}…` : words;
}

// --------------------------------------------------------------- checklists

/** The same text with the checklist line ticked or not; null when that line is no longer one. */
export function setCheck(text: string, line: number, checked: boolean): string | null {
  const lines = text.split("\n");
  if (lines[line] === undefined || !CHECK.test(lines[line])) return null;
  lines[line] = lines[line].replace(/\[[ xX]?\]/, checked ? "[x]" : "[ ]");
  return lines.join("\n");
}

const checkWords = (line: string | undefined) => (line === undefined ? null : (CHECK.exec(line)?.[3] ?? null));

/** Where a checklist line is now, after someone else's edit: the same words, nearest to where it was. */
export function findCheck(now: string, before: string, line: number): number | null {
  const words = checkWords(before.split("\n")[line]);
  if (words === null) return null;
  const at = now.split("\n").flatMap((l, i) => (checkWords(l) === words ? [i] : []));
  return at.length ? at.reduce((a, b) => (Math.abs(b - line) < Math.abs(a - line) ? b : a)) : null;
}

/** The checklist lines around `line`: its whole checklist. */
export function checklistAt(blocks: readonly Block[], line: number): ListBlock[] {
  const isCheck = (b: Block | undefined): b is ListBlock => b?.type === "li" && b.kind === "check";
  const at = blocks.findIndex((b) => b.line === line);
  if (!isCheck(blocks[at])) return [];
  let from = at;
  let to = at;
  while (isCheck(blocks[from - 1])) from--;
  while (isCheck(blocks[to + 1])) to++;
  return blocks.slice(from, to + 1).filter(isCheck);
}

export function withoutLines(text: string, lines: readonly number[]): string {
  const gone = new Set(lines);
  return text
    .split("\n")
    .filter((_, i) => !gone.has(i))
    .join("\n")
    .replace(/\n+$/, "");
}
