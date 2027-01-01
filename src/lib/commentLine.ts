import type { CommentMention, CommentSummary } from "@/app/contracts/responses";

/** FEAT-29: a comment's words, and the line about comments under a task. Apart from `comments.ts`, which only the panel loads. */

// ------------------------------------------------------------------ text with mentions and links

export type TextPart = { kind: "text"; text: string } | { kind: "mention"; text: string; me: boolean } | { kind: "link"; text: string; href: string };

const URL_RE = /https?:\/\/[^\s<>"]+/gi;
const escapeRe = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/** An http(s) address as the browser reads it, or null. */
function safeHref(raw: string): string | null {
  try {
    const u = new URL(raw);
    return u.protocol === "http:" || u.protocol === "https:" ? u.href : null;
  } catch {
    return null;
  }
}

/** Splits a comment into plain text, the people it mentions ("@You" for me) and links. */
export function textParts(body: string, mentions: readonly CommentMention[], me: string): TextPart[] {
  const out: TextPart[] = [];
  const names = [...mentions].sort((a, b) => b.username.length - a.username.length);
  const mentionRe = names.length ? new RegExp(`@(${names.map((m) => escapeRe(m.username)).join("|")})(?![\\w])`, "gi") : null;
  const text = (s: string) => {
    if (!s) return;
    const last = out[out.length - 1];
    if (last?.kind === "text") last.text += s;
    else out.push({ kind: "text", text: s });
  };
  const withMentions = (s: string) => {
    if (!mentionRe) return text(s);
    let at = 0;
    for (const m of s.matchAll(mentionRe)) {
      const i = m.index ?? 0;
      // "a@sam" is an address, not a mention.
      if (i > 0 && /\w/.test(s[i - 1])) continue;
      const who = names.find((n) => n.username.toLowerCase() === m[1].toLowerCase());
      if (!who) continue;
      text(s.slice(at, i));
      out.push({ kind: "mention", text: who.user_id === me ? "@You" : `@${who.username}`, me: who.user_id === me });
      at = i + m[0].length;
    }
    text(s.slice(at));
  };
  let at = 0;
  for (const m of body.matchAll(URL_RE)) {
    const i = m.index ?? 0;
    const raw = m[0].replace(/[.,;:!?'")\]]+$/, "");
    const href = safeHref(raw);
    if (!href) continue;
    withMentions(body.slice(at, i));
    out.push({ kind: "link", text: raw, href });
    at = i + raw.length;
  }
  withMentions(body.slice(at));
  return out;
}

/** The comment on one line, with "@You" for me. */
export const oneLine = (body: string, mentions: readonly CommentMention[], me: string): string =>
  textParts(body, mentions, me)
    .map((p) => p.text)
    .join("")
    .replace(/\s+/g, " ")
    .trim();

/** What a comment with only files says on one line. */
export const filesAdded = (n: number): string => (n === 1 ? "Added a file" : n > 1 ? `Added ${n} files` : "");

// ------------------------------------------------------------------ the line under a task

export interface CommentLineText {
  /** "Sam" or "You". */
  name: string;
  text: string;
  unread: boolean;
  /** New ones besides the one shown. */
  more: number;
  /** What a screen reader hears. */
  label: string;
}

export const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

export function commentLine(c: CommentSummary, me: string, title: string): CommentLineText {
  const name = c.last.user_id === me ? "You" : c.last.username;
  const text = oneLine(c.last.body, c.last.mentions, me) || filesAdded(c.last.files);
  const more = Math.max(0, c.unread - 1);
  return {
    name,
    text,
    unread: c.unread > 0,
    more,
    label: `Comments on ${title}: ${plural(c.count, "comment")}${c.unread ? `, ${c.unread} new` : ""}. ${name}: ${text}`,
  };
}

/** "4 · 2 new", and "4" when everything is read. */
export const commentCount = (c: Pick<CommentSummary, "count" | "unread">): string => `${c.count}${c.unread ? ` · ${c.unread} new` : ""}`;
