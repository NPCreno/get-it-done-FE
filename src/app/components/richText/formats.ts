import { Bold, Code, Heading, Heading2, Italic, Link, List, ListChecks, ListOrdered, Minus, SquareCode, Strikethrough, TextQuote, type LucideIcon } from "lucide-react";

/** FEAT-30: the thirteen formats, their names and keys, once for the bubble, the Insert menu, the phone row and the keyboard. */
export type FormatId = "bold" | "italic" | "strike" | "code" | "link" | "h1" | "h2" | "ul" | "ol" | "check" | "quote" | "codeblock" | "divider";

interface Keys {
  /** KeyboardEvent.code, so Shift and Alt don't change it. */
  code: string;
  shift?: true;
  alt?: true;
  /** What it says on the key. */
  show: string;
}
export interface Format {
  label: string;
  /** In the phone's sheet, where there is less room. */
  short?: string;
  icon: LucideIcon;
  keys?: Keys;
  /** Typed at the start of a line. */
  typed?: string;
}

export const FORMATS: Record<FormatId, Format> = {
  bold: { label: "Bold", icon: Bold, keys: { code: "KeyB", show: "B" } },
  italic: { label: "Italic", icon: Italic, keys: { code: "KeyI", show: "I" } },
  strike: { label: "Strikethrough", short: "Strike", icon: Strikethrough, keys: { code: "KeyX", shift: true, show: "X" } },
  code: { label: "Inline code", short: "Code", icon: Code, keys: { code: "KeyE", show: "E" } },
  link: { label: "Link", icon: Link, keys: { code: "KeyK", show: "K" } },
  h1: { label: "Heading", icon: Heading, keys: { code: "Digit1", alt: true, show: "1" }, typed: "#" },
  h2: { label: "Small heading", short: "Small head", icon: Heading2, keys: { code: "Digit2", alt: true, show: "2" }, typed: "##" },
  ul: { label: "Bullet list", short: "Bullets", icon: List, keys: { code: "Digit8", shift: true, show: "8" }, typed: "-" },
  ol: { label: "Numbered list", short: "Numbers", icon: ListOrdered, keys: { code: "Digit7", shift: true, show: "7" }, typed: "1." },
  check: { label: "Checklist", icon: ListChecks, keys: { code: "Digit9", shift: true, show: "9" }, typed: "[]" },
  quote: { label: "Quote", icon: TextQuote, keys: { code: "Period", shift: true, show: "." }, typed: ">" },
  codeblock: { label: "Code block", icon: SquareCode, keys: { code: "KeyC", alt: true, show: "C" }, typed: "```" },
  divider: { label: "Divider", icon: Minus, typed: "---" },
};

export const BUBBLE: readonly (readonly FormatId[])[] = [
  ["bold", "italic", "strike", "code", "link"],
  ["h1", "ul", "check"],
];
export const INSERT: readonly FormatId[] = ["h1", "h2", "ul", "ol", "check", "quote", "codeblock", "divider"];
export const PHONE_ROW: readonly (readonly FormatId[])[] = [
  ["bold", "italic"],
  ["h1", "ul", "check", "link"],
];
export const PHONE_MORE: readonly FormatId[] = ["strike", "code", "h2", "ol", "quote", "codeblock", "divider"];

export function isApple(): boolean {
  return typeof navigator !== "undefined" && /mac|iphone|ipad|ipod/i.test(navigator.platform);
}

/** "⌘⇧8", or "Ctrl+Shift+8". */
export function keyText(id: FormatId, apple = isApple()): string {
  const k = FORMATS[id].keys;
  if (!k) return "";
  return apple ? `⌘${k.shift ? "⇧" : ""}${k.alt ? "⌥" : ""}${k.show}` : ["Ctrl", ...(k.shift ? ["Shift"] : []), ...(k.alt ? ["Alt"] : []), k.show].join("+");
}

type KeyPress = Pick<KeyboardEvent, "code" | "key" | "ctrlKey" | "metaKey" | "shiftKey" | "altKey" | "getModifierState">;

/** The format a key press asks for. AltGr types characters (it reads as Ctrl+Alt), so it never does. */
export function formatOfKey(e: KeyPress, apple = isApple()): FormatId | null {
  if (!(apple ? e.metaKey && !e.ctrlKey : e.ctrlKey && !e.metaKey) || e.getModifierState("AltGraph")) return null;
  const letter = /^[a-z]$/i.test(e.key) ? `Key${e.key.toUpperCase()}` : null;
  const hit = (Object.keys(FORMATS) as FormatId[]).find((id) => {
    const k = FORMATS[id].keys;
    // Letters by what they type (Dvorak, AZERTY), the rest by where they are.
    return k && !!k.shift === e.shiftKey && !!k.alt === e.altKey && (k.code.startsWith("Key") && letter ? letter : e.code) === k.code;
  });
  return hit ?? null;
}

/** What a line's first characters, up to the space just typed, turn it into. */
export function lineShortcut(typed: string): { id: FormatId; start?: number; checked?: boolean } | null {
  const number = /^(\d{1,4})[.)] $/.exec(typed);
  if (number) return { id: "ol", start: Number(number[1]) };
  const check = /^(?:[-*] )?\[([ xX]?)\] $/.exec(typed);
  if (check) return { id: "check", checked: /x/i.test(check[1]) };
  const id = ({ "# ": "h1", "## ": "h2", "### ": "h2", "- ": "ul", "* ": "ul", "> ": "quote", "``` ": "codeblock", "--- ": "divider" } as Record<string, FormatId>)[typed];
  return id ? { id } : null;
}
