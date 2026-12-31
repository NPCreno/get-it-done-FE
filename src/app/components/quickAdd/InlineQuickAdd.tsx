"use client";
import { useId, useRef, type ReactNode } from "react";
import { controlClasses } from "@/app/components/ui/field";
import { isUserFacing } from "@/lib/apiClient";
import { quickDraft, titleProblem } from "@/lib/quickAdd";
import type { ListTagsApi } from "@/app/components/tags/TagFilter";
import { TAG_COPY, tagKey } from "@/lib/tags";
import { cn } from "@/lib/utils";
import type { ToastController } from "@/hooks/toastController";
import { SmartField } from "./SmartField";
import { QuickLive, QuickNotes, QuickParts } from "./QuickPreview";
import { glowWhenListed } from "./glow";
import { idIn, useQuickCreate } from "./useQuickCreate";
import { useSmartText } from "./useSmartText";

/**
 * FEAT-24: a board column's and the project page's add box. It reads dates and priorities like the pop-up and shows
 * them in one line under the box; # means nothing here, because the project is already chosen.
 */
export default function InlineQuickAdd({
  projectId,
  title,
  label,
  placeholder,
  hint,
  submit: submitButton,
  focusOnOpen = false,
  onCancel,
  onLeaveEmpty,
  tagFilter,
  toast,
  className,
}: {
  projectId: string;
  /** The project's name, for the form's label. */
  title: string;
  label: string;
  placeholder: string;
  hint?: string;
  /** The button at the end of the box (the project page's "Add"). */
  submit?: ReactNode;
  focusOnOpen?: boolean;
  onCancel?: () => void;
  onLeaveEmpty?: () => void;
  /** FEAT-26: the list's tag filter; a new task it hides is said to be added. */
  tagFilter?: ListTagsApi;
  toast: ToastController;
  className?: string;
}) {
  const id = useId();
  const smart = useSmartText();
  const create = useQuickCreate();
  const busy = useRef(false);
  const field = useRef<HTMLTextAreaElement | null>(null);
  const form = useRef<HTMLFormElement>(null);

  const add = async () => {
    const sent = smart.text;
    if (!sent.trim() || busy.current) return;
    const draft = quickDraft(smart.parsed, { projectId });
    if (!draft) {
      toast.error(titleProblem(smart.parsed.title) ?? "");
      return;
    }
    busy.current = true;
    const r = await create(draft);
    busy.current = false;
    if (r.ok) {
      // Only what was sent is cleared: text typed while it saved stays.
      smart.replace((s) => (s.text === sent ? { ...s, text: "", kept: [], lastKept: null } : s));
      const ids = tagFilter?.tags.filter((t) => draft.tags?.some((n) => tagKey(n) === tagKey(t.name))).map((t) => t.id);
      if (tagFilter && !tagFilter.pass({ tags: ids })) toast.success(TAG_COPY.addedHidden);
      glowWhenListed(idIn(r.data, "task_id"));
    } else if (isUserFacing(r)) {
      toast.failure(r);
    }
  };

  const { parsed } = smart;
  return (
    <form
      ref={form}
      aria-label={`Add a task to ${title}`}
      className={cn("flex flex-col gap-1", className)}
      onSubmit={(e) => {
        e.preventDefault();
        void add();
        field.current?.focus();
      }}
      onBlur={(e) => {
        if (!smart.text.trim() && !form.current?.contains(e.relatedTarget as Node | null)) onLeaveEmpty?.();
      }}
    >
      <div className="flex items-start gap-2">
        <label htmlFor={id} className="sr-only">
          {label}
        </label>
        <div
          className={cn(
            controlClasses(),
            "flex min-w-0 flex-1 items-center py-1 focus-within:[outline-style:solid] focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-focus-ring"
          )}
        >
          <SmartField
            ref={(el) => {
              if (el && !field.current && focusOnOpen) el.focus();
              field.current = el;
            }}
            id={id}
            className="flex-1"
            smart={smart}
            placeholder={placeholder}
            aria-describedby={hint ? `${id}-hint` : undefined}
            onEnter={() => void add()}
            onKey={(e) => {
              if (e.key !== "Escape" || !onCancel) return false;
              e.preventDefault();
              onCancel();
              return true;
            }}
          />
        </div>
        {submitButton}
      </div>
      {parsed.parts.length ? (
        <div className="flex flex-wrap items-center gap-x-1.5 gap-y-1 px-0.5">
          <QuickParts smart={smart} />
        </div>
      ) : null}
      <QuickNotes smart={smart} />
      {hint ? (
        <span id={`${id}-hint`} className="text-xs leading-4 text-secondary">
          {hint}
        </span>
      ) : null}
      <QuickLive smart={smart} projectTitle={null} saved="" />
    </form>
  );
}
