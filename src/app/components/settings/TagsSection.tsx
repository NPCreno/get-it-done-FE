"use client";
import { useEffect, useId, useRef, useState } from "react";
import Link from "next/link";
import { Check, Ellipsis } from "lucide-react";
import { TagDot } from "@/app/components/tags/TaskTags";
import { Button } from "@/app/components/ui/button";
import { FieldHint, Input, controlClasses, fieldLabelClasses } from "@/app/components/ui/field";
import { Menu, MenuItem, MenuSeparator } from "@/app/components/ui/menu";
import { ConfirmDialog, Dialog } from "@/app/components/ui/overlay";
import { TAG_COLORS, TAG_NAME_MAX, type TagColor } from "@/app/contracts/enums";
import type { Tag } from "@/app/contracts/responses";
import type { ToastController } from "@/hooks/toastController";
import { isUserFacing } from "@/lib/apiClient";
import { useTagEdits, useTags } from "@/lib/query/tags";
import { settled, type Settled } from "@/lib/query/unwrap";
import { TAG_COPY, cleanTagName, tagNameProblem, tasksText } from "@/lib/tags";
import { cn } from "@/lib/utils";
import { SettingsSection } from "./SettingsSection";

export const tagHref = (id: string) => `/tags/${encodeURIComponent(id)}`;

/** FEAT-26 Settings › Tags: rename, change color, merge, delete; a count opens every task with the tag. */
export default function TagsSection({ toast }: { toast: ToastController }) {
  const { known, tags } = useTags();
  const { update, merge, remove } = useTagEdits();
  const heading = useRef<HTMLHeadingElement>(null);
  const [editing, setEditing] = useState<{ id: string; what: "name" | "color" } | null>(null);
  const [merging, setMerging] = useState<Tag | null>(null);
  const [deleting, setDeleting] = useState<Tag | null>(null);

  // "Manage in Settings" opens the page here; the section is not there until the tags have loaded.
  useEffect(() => {
    if (known && window.location.hash === "#tags") heading.current?.scrollIntoView({ block: "start" });
  }, [known]);

  if (!known) return null;

  const tell = (r: Settled<unknown>): boolean => {
    if (!r.ok && isUserFacing(r.failure)) toast.failure(r.failure);
    return r.ok;
  };
  // The form or the colors go away: the focus returns to that tag's menu button.
  const stopEditing = (id: string) => {
    setEditing(null);
    requestAnimationFrame(() => document.getElementById(`tag-options-${id}`)?.focus());
  };
  const save = async (id: string, body: { name?: string; color?: TagColor }) => {
    if (tell(await settled(update.mutateAsync({ id, body })))) stopEditing(id);
  };

  return (
    <SettingsSection id="tags" title={TAG_COPY.tags} description={TAG_COPY.private} headingRef={heading}>
      {tags.length === 0 ? (
        <p className="text-sm leading-5 text-secondary">{TAG_COPY.noneYet}</p>
      ) : (
        <ul className="rounded-card border border-border bg-surface-raised">
          {tags.map((t) => (
            <li key={t.id} className="border-t border-border py-1.5 pl-4 pr-1 first:border-t-0">
              {editing?.id === t.id && editing.what === "name" ? (
                <RenameForm
                  tag={t}
                  others={tags.filter((o) => o.id !== t.id)}
                  pending={update.isPending}
                  onCancel={() => stopEditing(t.id)}
                  onSave={(name) => (name === t.name ? stopEditing(t.id) : void save(t.id, { name }))}
                />
              ) : (
                <div className="flex min-h-11 items-center gap-2.5">
                  <TagDot color={t.color} className="size-2.5" />
                  <span className="min-w-0 flex-1 truncate" title={t.name}>
                    {t.name}
                  </span>
                  <Link
                    href={tagHref(t.id)}
                    aria-label={`${tasksText(t.count)} tagged ${t.name}`}
                    className="inline-flex min-h-11 shrink-0 items-center text-sm leading-5 text-secondary underline underline-offset-2 hover:text-primary focus-visible:[outline-style:solid] focus-visible:outline-2 focus-visible:outline-focus-ring"
                  >
                    {tasksText(t.count)}
                  </Link>
                  <Menu
                    trigger={
                      <Button variant="ghost" size="icon" id={`tag-options-${t.id}`} aria-label={`Options for tag ${t.name}`} className="text-secondary">
                        <Ellipsis aria-hidden="true" strokeWidth={2} />
                      </Button>
                    }
                  >
                    <MenuItem onSelect={() => setEditing({ id: t.id, what: "name" })}>Rename</MenuItem>
                    <MenuItem onSelect={() => setEditing({ id: t.id, what: "color" })}>Change color</MenuItem>
                    <MenuItem disabled={tags.length < 2} onSelect={() => setMerging(t)}>
                      Merge into…
                    </MenuItem>
                    <MenuSeparator />
                    <MenuItem destructive onSelect={() => setDeleting(t)}>
                      Delete
                    </MenuItem>
                  </Menu>
                </div>
              )}
              {editing?.id === t.id && editing.what === "color" ? (
                <ColorPicker tag={t} pending={update.isPending} onPick={(color) => (color === t.color ? stopEditing(t.id) : void save(t.id, { color }))} onCancel={() => stopEditing(t.id)} />
              ) : null}
            </li>
          ))}
        </ul>
      )}

      {merging ? (
        <MergeDialog
          tag={merging}
          others={tags.filter((t) => t.id !== merging.id)}
          pending={merge.isPending}
          onClose={() => setMerging(null)}
          onMerge={async (into) => {
            const ok = tell(await settled(merge.mutateAsync({ id: merging.id, into: into.id })));
            setMerging(null);
            if (!ok) return;
            toast.success(`Merged #${merging.name} into #${into.name}`);
            heading.current?.focus();
          }}
        />
      ) : null}
      <ConfirmDialog
        open={deleting !== null}
        onOpenChange={(o) => !o && setDeleting(null)}
        title={`Delete #${deleting?.name ?? ""}?`}
        body={`${!deleting?.count ? "No task is deleted." : deleting.count === 1 ? "The task stays." : `The ${deleting.count} tasks stay.`} Only the tag is removed${deleting?.count ? ` from ${deleting.count === 1 ? "it" : "them"}` : ""}.`}
        note="This can’t be undone."
        cancelLabel="Cancel"
        confirmLabel="Delete tag"
        pending={remove.isPending}
        onConfirm={async () => {
          if (!deleting) return;
          const ok = tell(await settled(remove.mutateAsync(deleting.id)));
          setDeleting(null);
          if (!ok) return;
          toast.success(`Deleted #${deleting.name}`);
          heading.current?.focus();
        }}
      />
    </SettingsSection>
  );
}

function RenameForm({
  tag,
  others,
  pending,
  onSave,
  onCancel,
}: {
  tag: Tag;
  others: readonly Tag[];
  pending: boolean;
  onSave: (name: string) => void;
  onCancel: () => void;
}) {
  const id = useId();
  const [name, setName] = useState(tag.name);
  const [problem, setProblem] = useState<string | null>(null);
  const field = useRef<HTMLInputElement>(null);
  useEffect(() => {
    field.current?.focus();
    field.current?.select();
  }, []);
  return (
    <form
      className="flex flex-col gap-1.5 py-1 pr-3"
      onSubmit={(e) => {
        e.preventDefault();
        const wrong = tagNameProblem(name, others);
        setProblem(wrong);
        if (!wrong && !pending) onSave(cleanTagName(name));
      }}
    >
      <div className="flex flex-wrap items-center gap-2">
        <Input
          ref={field}
          aria-label={`New name for ${tag.name}`}
          aria-describedby={problem ? `${id}-hint` : undefined}
          invalid={problem !== null}
          className="min-w-[160px] flex-1"
          value={name}
          maxLength={TAG_NAME_MAX}
          autoComplete="off"
          onChange={(e) => {
            setName(e.target.value);
            setProblem(null);
          }}
          onKeyDown={(e) => {
            if (e.key === "Escape") onCancel();
          }}
        />
        <Button type="submit" disabled={pending}>
          Save
        </Button>
        <Button variant="secondary" onClick={onCancel}>
          Cancel
        </Button>
      </div>
      {problem ? (
        <FieldHint tone="error" id={`${id}-hint`}>
          {problem}
        </FieldHint>
      ) : null}
    </form>
  );
}

function ColorPicker({ tag, pending, onPick, onCancel }: { tag: Tag; pending: boolean; onPick: (c: TagColor) => void; onCancel: () => void }) {
  const first = useRef<HTMLButtonElement>(null);
  useEffect(() => first.current?.focus(), []);
  return (
    // eslint-disable-next-line jsx-a11y/no-noninteractive-element-interactions -- Escape closes the colors
    <div
      role="group"
      aria-label={`Color for #${tag.name}`}
      className="flex flex-col gap-1 pb-2 pr-3"
      onKeyDown={(e) => {
        if (e.key === "Escape") onCancel();
      }}
    >
      <span aria-hidden="true" className="text-[13px] leading-5 text-secondary">
        Color for #{tag.name}
      </span>
      <div className="grid grid-cols-2 gap-1 sm:grid-cols-4">
        {TAG_COLORS.map((c) => {
          const on = c === tag.color;
          return (
            <button
              key={c}
              ref={on ? first : undefined}
              type="button"
              aria-pressed={on}
              disabled={pending}
              onClick={() => onPick(c)}
              className={cn(
                "flex min-h-11 items-center gap-2 rounded-control border px-2.5 text-sm leading-5 focus-visible:[outline-style:solid] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus-ring",
                on ? "border-accent-fill bg-accent-subtle" : "border-border hover:bg-surface-sunken"
              )}
            >
              <TagDot color={c} className="size-3.5" />
              {c}
              {on ? <Check aria-hidden="true" strokeWidth={2.5} className="ml-auto size-4" /> : null}
            </button>
          );
        })}
      </div>
    </div>
  );
}

function MergeDialog({
  tag,
  others,
  pending,
  onClose,
  onMerge,
}: {
  tag: Tag;
  others: readonly Tag[];
  pending: boolean;
  onClose: () => void;
  onMerge: (into: Tag) => Promise<void>;
}) {
  const id = useId();
  const [intoId, setIntoId] = useState(others[0]?.id ?? "");
  const into = others.find((t) => t.id === intoId) ?? others[0];
  if (!into) return null;
  return (
    <Dialog
      open
      onOpenChange={(o) => !o && onClose()}
      title={`Merge #${tag.name} into…`}
      description={`${tasksText(tag.count)} with #${tag.name} ${tag.count === 1 ? "gets" : "get"} #${into.name}. #${tag.name} is removed. Tasks that already have both keep one #${into.name}.`}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button disabled={pending} aria-busy={pending || undefined} onClick={() => void onMerge(into)}>
            Merge
          </Button>
        </>
      }
    >
      <label htmlFor={id} className={fieldLabelClasses}>
        Merge into
      </label>
      <select id={id} className={controlClasses()} value={into.id} onChange={(e) => setIntoId(e.target.value)}>
        {others.map((t) => (
          <option key={t.id} value={t.id}>
            #{t.name}
          </option>
        ))}
      </select>
    </Dialog>
  );
}
