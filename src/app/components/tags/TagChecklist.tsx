"use client";
import { useId, useState } from "react";
import { Check } from "lucide-react";
import { Input } from "@/app/components/ui/field";
import type { TagMatch } from "@/app/contracts/enums";
import type { Tag } from "@/app/contracts/responses";
import { TAG_COPY, TAG_SEARCH_FROM, filterWords, matchTags, type PickedTags } from "@/lib/tags";
import { cn } from "@/lib/utils";
import { TagDot } from "./TaskTags";

const RING =
  "has-[:focus-visible]:[outline-style:solid] has-[:focus-visible]:outline-2 has-[:focus-visible]:-outline-offset-2 has-[:focus-visible]:outline-focus-ring";

/** One tag with its checkbox and count: in the filter and in the editor's picker. */
export function TagCheck({
  tag,
  count,
  on,
  onChange,
  disabled = false,
}: {
  tag: Pick<Tag, "name" | "color">;
  count: number;
  on: boolean;
  onChange: () => void;
  disabled?: boolean;
}) {
  return (
    <label
      className={cn(
        "flex min-h-11 items-center gap-2.5 rounded-control px-2 font-body text-[15px] leading-5",
        RING,
        disabled ? "cursor-not-allowed opacity-45" : "cursor-pointer hover:bg-surface-sunken"
      )}
    >
      <input type="checkbox" checked={on} disabled={disabled} onChange={onChange} className="sr-only" />
      <span
        aria-hidden="true"
        className={cn("grid size-5 shrink-0 place-items-center rounded-[5px] border-2", on ? "border-accent-fill bg-accent-fill text-on-accent" : "border-border-strong")}
      >
        {on ? <Check strokeWidth={3} className="size-3.5" /> : null}
      </span>
      <TagDot color={tag.color} />
      <span className="min-w-0 truncate" title={tag.name}>
        {tag.name}
      </span>
      <span className="ml-auto shrink-0 text-[13px] text-secondary">
        {count}
        <span className="sr-only">{count === 1 ? " task" : " tasks"}</span>
      </span>
    </label>
  );
}

function MatchSwitch({ value, onChange }: { value: TagMatch; onChange: (m: TagMatch) => void }) {
  const name = useId();
  return (
    <fieldset className="m-0 min-w-0 border-0 p-0">
      <legend className="px-2 pb-1 pt-1.5 text-[13px] font-semibold leading-5 text-secondary">{TAG_COPY.whenTwo}</legend>
      <div className="mx-2 flex gap-0.5 rounded-field border border-border p-[3px]">
        {(["all", "any"] as const).map((m) => (
          <label
            key={m}
            className={cn(
              "flex min-h-11 flex-1 cursor-pointer items-center justify-center rounded-[8px] px-2 text-[13px] font-semibold leading-5 sm:min-h-9",
              RING,
              m === value ? "bg-accent-subtle text-primary" : "text-secondary hover:bg-surface-sunken"
            )}
          >
            <input type="radio" name={name} checked={m === value} onChange={() => onChange(m)} className="sr-only" />
            {m === "all" ? TAG_COPY.hasAll : TAG_COPY.hasAny}
          </label>
        ))}
      </div>
    </fieldset>
  );
}

/** The filter's body: my tags with this list's counts, a search past 8, and Has all / Has any from 2 picked. */
export function TagChecklist({
  tags,
  counts,
  picked,
  onChange,
}: {
  tags: readonly Tag[];
  counts: ReadonlyMap<string, number>;
  picked: PickedTags;
  onChange: (next: PickedTags) => void;
}) {
  const [q, setQ] = useState("");
  const n = (t: Tag) => counts.get(t.id) ?? 0;
  const shown = matchTags(q, tags).sort((a, b) => n(b) - n(a));
  const toggle = (id: string) =>
    onChange({ ...picked, tags: picked.tags.includes(id) ? picked.tags.filter((t) => t !== id) : [...picked.tags, id] });
  return (
    <div className="flex flex-col gap-1 font-body">
      {tags.length > TAG_SEARCH_FROM ? (
        <Input type="search" aria-label={TAG_COPY.search} placeholder={TAG_COPY.search} value={q} onChange={(e) => setQ(e.target.value)} autoComplete="off" />
      ) : null}
      <div role="group" aria-label={TAG_COPY.tags} className="max-h-[min(320px,40dvh)] overflow-y-auto">
        {shown.map((t) => (
          <TagCheck key={t.id} tag={t} count={n(t)} on={picked.tags.includes(t.id)} onChange={() => toggle(t.id)} />
        ))}
        {shown.length === 0 ? <p className="px-2 py-2 text-[13px] leading-5 text-secondary">No tag matches “{q.trim()}”</p> : null}
      </div>
      {picked.tags.length > 1 ? (
        <>
          <MatchSwitch value={picked.match} onChange={(match) => onChange({ ...picked, match })} />
          <p className="px-2 pb-1 text-[13px] leading-5 text-secondary">
            {picked.match === "all" ? TAG_COPY.hasAll : TAG_COPY.hasAny}: tasks with {filterWords(picked, tags)}. Counts are for this list.
          </p>
        </>
      ) : null}
    </div>
  );
}
