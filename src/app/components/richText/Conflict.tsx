"use client";
import { useEffect, useRef, useState } from "react";
import { Button } from "@/app/components/ui/button";
import { diffWords, type DiffPart } from "@/lib/textDiff";
import { whose } from "./useDescription";

/** FEAT-30: someone else saved while I was writing. Both texts are kept until one is chosen. */
export default function Conflict({ by, mine, theirs, onKeep, onTake }: { by: string; mine: () => string; theirs: string; onKeep: () => void; onTake: () => void }) {
  const [parts, setParts] = useState<[DiffPart[], DiffPart[]] | null>(null);
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    // In a block: newer browsers answer with a promise, which is no cleanup.
    box.current?.scrollIntoView({ block: "nearest" });
  }, []);
  return (
    <div ref={box} role="alert" className="flex flex-col gap-2 rounded-field border border-border-strong bg-accent-subtle p-3 text-sm leading-5 text-primary">
      <p>
        <b>{by}</b> saved changes while you were editing. Nothing is lost.
      </p>
      {parts ? (
        <div className="grid gap-2 min-[600px]:grid-cols-2">
          <Side title="Yours" parts={parts[0]} />
          <Side title={by === "Someone" ? "Theirs" : whose(by)} parts={parts[1]} />
        </div>
      ) : null}
      <div className="flex flex-wrap gap-2">
        <Button variant="secondary" size="sm" aria-expanded={parts !== null} onClick={() => setParts(parts ? null : diffWords(mine(), theirs))}>
          {parts ? "Hide" : "Compare"}
        </Button>
        <Button variant="secondary" size="sm" onClick={onKeep}>
          Keep mine
        </Button>
        <Button variant="secondary" size="sm" onClick={onTake}>
          Use {by === "Someone" ? "theirs" : whose(by)}
        </Button>
      </div>
    </div>
  );
}

function Side({ title, parts }: { title: string; parts: DiffPart[] }) {
  return (
    <section aria-label={title} className="flex min-w-0 flex-col rounded-control border border-border bg-surface-raised">
      <h4 className="border-b border-border px-3 py-1.5 text-[13px] font-bold">{title}</h4>
      {/* eslint-disable-next-line jsx-a11y/no-noninteractive-tabindex -- it scrolls */}
      <p tabIndex={0} className="max-h-52 overflow-y-auto whitespace-pre-wrap break-words px-3 py-2 text-[13px] leading-5">
        {parts.length
          ? parts.map((p, i) =>
              p.changed ? (
                <mark key={i} className="bg-transparent font-bold text-primary underline decoration-2 underline-offset-2">
                  {p.text}
                </mark>
              ) : (
                <span key={i}>{p.text}</span>
              )
            )
          : "Empty"}
      </p>
    </section>
  );
}
