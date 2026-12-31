"use client";
import { useEffect, useId, useRef, useState } from "react";
import { Plus, X } from "lucide-react";
import { SORT_PHONE_QUERY } from "@/app/components/sort/SortControl";
import { Input, fieldLabelClasses } from "@/app/components/ui/field";
import { Sheet } from "@/app/components/ui/overlay";
import { TAGS_PER_TASK, TAG_NAME_MAX } from "@/app/contracts/enums";
import type { Tag } from "@/app/contracts/responses";
import { useMediaQuery } from "@/hooks/useMediaQuery";
import { useTags } from "@/lib/query/tags";
import { TAG_COPY, matchTags, namedTags, newTagName, tagKey, usedText } from "@/lib/tags";
import { cn } from "@/lib/utils";
import { TagCheck } from "./TagChecklist";
import { TagDot } from "./TaskTags";

/** On the field's wrapper while its list is open: Escape closes the list, not the dialog around it. */
export const TAG_LIST_OPEN = "data-tag-list-open";
export const escapesTagList = (e: { target: EventTarget | null }) =>
  e.target instanceof Element && e.target.closest(`[${TAG_LIST_OPEN}]`) !== null;

/** FEAT-26: "Tags" in the task form. It holds names; the ones that are no tag yet are made when the task is saved. */
export function TagsField({ value, onChange, disabled }: { value: readonly string[]; onChange: (names: string[]) => void; disabled?: boolean }) {
  const id = useId();
  const { known, tags } = useTags();
  const phone = useMediaQuery(SORT_PHONE_QUERY);
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const add = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open || phone) return;
    const outside = (e: PointerEvent) => {
      if (!box.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("pointerdown", outside);
    return () => document.removeEventListener("pointerdown", outside);
  }, [open, phone]);

  if (!known) return null;
  const chips = namedTags(value, tags);
  const close = () => {
    setOpen(false);
    add.current?.focus();
  };
  const remove = (name: string) => {
    onChange(value.filter((n) => tagKey(n) !== tagKey(name)));
    add.current?.focus();
  };
  const picker = <TagPicker value={value} tags={tags} onChange={onChange} />;

  return (
    <div ref={box} className="flex min-w-0 flex-col gap-1.5" {...(open && !phone ? { [TAG_LIST_OPEN]: "" } : {})}>
      <span id={`${id}-label`} className={fieldLabelClasses}>
        {TAG_COPY.tags}
      </span>
      <div
        role="group"
        aria-labelledby={`${id}-label`}
        className="flex min-h-[var(--h-field)] flex-wrap items-center gap-x-2 rounded-field border border-border-strong bg-surface-raised px-2 font-body text-[15px] leading-5 text-primary [border-width:var(--bw-field)]"
      >
        {chips.map((t) => (
          <span key={tagKey(t.name)} className="inline-flex min-w-0 items-center gap-1.5 pl-1">
            <TagDot color={t.color} />
            <span className="max-w-[150px] truncate" title={t.name}>
              {t.name}
            </span>
            <button
              type="button"
              disabled={disabled}
              aria-label={`Remove tag ${t.name}`}
              onClick={() => remove(t.name)}
              className="relative inline-flex size-6 shrink-0 items-center justify-center rounded-full text-secondary before:absolute before:-inset-x-1 before:-inset-y-2.5 before:content-[''] hover:bg-surface-sunken hover:text-primary focus-visible:[outline-style:solid] focus-visible:outline-2 focus-visible:outline-focus-ring"
            >
              <X aria-hidden="true" strokeWidth={2} className="size-3.5" />
            </button>
          </span>
        ))}
        <button
          ref={add}
          type="button"
          disabled={disabled}
          aria-expanded={open}
          aria-haspopup={phone ? "dialog" : undefined}
          aria-label="Add a tag"
          onClick={() => setOpen((o) => !o)}
          className="min-h-10 min-w-0 flex-1 rounded-control px-1 text-left text-secondary hover:text-primary focus-visible:[outline-style:solid] focus-visible:outline-2 focus-visible:outline-focus-ring"
        >
          {tags.length || chips.length ? TAG_COPY.add : TAG_COPY.addHint}
        </button>
      </div>
      {phone ? (
        <Sheet
          open={open}
          onOpenChange={setOpen}
          side="bottom"
          label={TAG_COPY.tags}
          closeText={TAG_COPY.done}
          onCloseAutoFocus={(e) => {
            e.preventDefault();
            add.current?.focus();
          }}
          header={<span className="font-heading text-lg leading-6 [font-weight:var(--w-heading)]">{TAG_COPY.tags}</span>}
        >
          {picker}
        </Sheet>
      ) : open ? (
        // eslint-disable-next-line jsx-a11y/no-static-element-interactions -- Escape inside the list closes it
        <div
          className="rounded-card border border-border bg-surface-raised p-2 shadow-raised"
          onKeyDown={(e) => {
            if (e.key !== "Escape") return;
            e.stopPropagation();
            close();
          }}
        >
          {picker}
        </div>
      ) : null}
    </div>
  );
}

export function TagPicker({ value, tags, onChange }: { value: readonly string[]; tags: readonly Tag[]; onChange: (names: string[]) => void }) {
  const [q, setQ] = useState("");
  const [tooLong, setTooLong] = useState(false);
  const field = useRef<HTMLInputElement>(null);
  // Not the `autoFocus` attribute: the sheet would move the focus again.
  useEffect(() => {
    const t = setTimeout(() => field.current?.focus(), 0);
    return () => clearTimeout(t);
  }, []);
  const has = (name: string) => value.some((n) => tagKey(n) === tagKey(name));
  const full = value.length >= TAGS_PER_TASK;
  // Tags made here count too, though they are saved with the task.
  const all = [
    ...tags,
    ...namedTags(value, tags)
      .filter((t) => t.isNew)
      .map((t) => ({ id: `new:${tagKey(t.name)}`, name: t.name, color: t.color, count: 0 })),
  ];
  const shown = matchTags(q, all);
  const fresh = newTagName(q, all);
  const color = fresh ? namedTags([fresh], all)[0].color : null;
  const toggle = (name: string) => {
    if (has(name)) onChange(value.filter((n) => tagKey(n) !== tagKey(name)));
    else if (!full) onChange([...value, name]);
  };
  const take = (name: string) => {
    toggle(name);
    setQ("");
    setTooLong(false);
    field.current?.focus();
  };

  return (
    <div className="flex flex-col gap-1 font-body">
      <Input
        ref={field}
        aria-label={TAG_COPY.searchOrCreate}
        placeholder={TAG_COPY.searchOrCreate}
        value={q}
        autoComplete="off"
        enterKeyHint="done"
        onChange={(e) => {
          const next = e.target.value.replace(/^\s*[#+]/, "");
          setTooLong(next.length > TAG_NAME_MAX);
          setQ(next.slice(0, TAG_NAME_MAX));
        }}
        onKeyDown={(e) => {
          if (e.key !== "Enter" || e.nativeEvent.isComposing) return;
          e.preventDefault();
          const exact = shown.find((t) => tagKey(t.name) === tagKey(q));
          const name = exact?.name ?? (q.trim() ? (fresh ?? shown[0]?.name) : undefined);
          if (name && (!full || has(name))) take(name);
        }}
      />
      {tooLong ? (
        <p role="status" className="px-2 text-[13px] leading-5 text-secondary">
          {TAG_COPY.nameMax}
        </p>
      ) : null}
      {fresh && color ? (
        <button
          type="button"
          disabled={full}
          onClick={() => take(fresh)}
          className="flex min-h-11 w-full items-center gap-2 rounded-control bg-accent-subtle px-2 text-left text-[15px] leading-5 text-primary focus-visible:[outline-style:solid] focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-focus-ring disabled:opacity-45"
        >
          <span className="inline-flex shrink-0 items-center gap-1 font-bold">
            <Plus aria-hidden="true" strokeWidth={2.5} className="size-4" />
            Create
          </span>
          <TagDot color={color} />
          <span className="min-w-0 truncate">{fresh}</span>
          <span className="ml-auto shrink-0 text-[13px] text-secondary">{color} · change later</span>
        </button>
      ) : null}
      {shown.length ? (
        <div role="group" aria-label={TAG_COPY.tags} className="max-h-[min(264px,40dvh)] overflow-y-auto">
          {shown.map((t) => (
            <TagCheck key={t.id} tag={t} count={t.count} on={has(t.name)} disabled={full && !has(t.name)} onChange={() => toggle(t.name)} />
          ))}
        </div>
      ) : null}
      <div className="flex min-h-9 flex-wrap items-center justify-between gap-x-3 px-2 text-[13px] leading-5 text-secondary">
        <span aria-live="polite" className={cn(full && "text-primary")}>
          {q.trim() && !shown.length ? `No tag matches “${q.trim()}”` : `${usedText(value.length, TAGS_PER_TASK)}${full ? `. ${TAG_COPY.full}` : ""}`}
        </span>
        <a
          href="/profileSettings#tags"
          target="_blank"
          rel="noreferrer"
          className="relative font-semibold text-accent-text underline underline-offset-2 before:absolute before:-inset-x-1 before:-inset-y-3 before:content-['']"
        >
          {TAG_COPY.manage}
        </a>
      </div>
    </div>
  );
}
