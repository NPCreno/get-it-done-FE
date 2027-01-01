import { Fragment } from "react";
import type { CommentMention } from "@/app/contracts/responses";
import { textParts } from "@/lib/commentLine";

/** A comment's words: line breaks kept, links open in a new tab, the people it names in bold. */
export function CommentText({ body, mentions, me }: { body: string; mentions: readonly CommentMention[]; me: string }) {
  return (
    <p className="whitespace-pre-wrap text-sm leading-[22px] text-primary [overflow-wrap:anywhere]">
      {textParts(body, mentions, me).map((p, i) =>
        p.kind === "link" ? (
          <a
            key={i}
            href={p.href}
            target="_blank"
            rel="noopener noreferrer nofollow"
            className="underline underline-offset-2 focus-visible:[outline-style:solid] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus-ring"
          >
            {p.text}
          </a>
        ) : p.kind === "mention" ? (
          <b key={i} className="font-bold">
            {p.text}
          </b>
        ) : (
          <Fragment key={i}>{p.text}</Fragment>
        )
      )}
    </p>
  );
}
