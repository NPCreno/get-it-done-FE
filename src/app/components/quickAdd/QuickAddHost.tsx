"use client";
import { useEffect, useId, useMemo, useRef, useState, useSyncExternalStore, type KeyboardEvent, type RefObject } from "react";
import { Maximize2, Plus } from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/app/components/shadcn/dialog";
import TaskEditorDialog from "@/app/components/tasks/TaskEditorDialog";
import { useTaskEditor } from "@/app/components/tasks/useTaskEditor";
import { Button } from "@/app/components/ui/button";
import { LAYER } from "@/app/components/ui/layers";
import { ToastView } from "@/app/components/ui/toast";
import type { ToastController } from "@/hooks/toastController";
import { useMediaQuery } from "@/hooks/useMediaQuery";
import { isUserFacing } from "@/lib/apiClient";
import { PROJECT_COLORS } from "@/lib/projectColors";
import { useCreateProject, useDeleteTask } from "@/lib/query/mutations";
import { useProjects, useProjectsOverview, useSessionUserId } from "@/lib/query/queries";
import { settled } from "@/lib/query/unwrap";
import {
  QUICK_COPY,
  addedText,
  buildLine,
  draftAge,
  dueIso,
  matchProjects,
  newProjectName,
  projectQueryAt,
  quickDraft,
  tagQueryAt,
  titleProblem,
  type QuickPlace,
  type QuickProject,
} from "@/lib/quickAdd";
import { enqueueQuickTask } from "@/lib/quickAddQueue";
import { matchTags, sameTags, tagKey } from "@/lib/tags";
import { useSharingEnabled } from "@/lib/sharing";
import { cn } from "@/lib/utils";
import ProjectSuggestions, { optionId, type Suggestion } from "./ProjectSuggestions";
import type { QuickMode } from "./QuickAddProvider";
import { QuickLive, QuickNotes, QuickPreview } from "./QuickPreview";
import { SmartField } from "./SmartField";
import { glowWhenListed } from "./glow";
import { clearDraft, readDraft, saveDraft } from "./quickDraftStore";
import { useKeyboardInset } from "./useKeyboardInset";
import { idIn, useQuickCreate } from "./useQuickCreate";
import { EMPTY_SMART, useSmartText, type SmartState } from "./useSmartText";

const subscribeOnline = (cb: () => void) => {
  window.addEventListener("online", cb);
  window.addEventListener("offline", cb);
  return () => {
    window.removeEventListener("online", cb);
    window.removeEventListener("offline", cb);
  };
};

const C = {
  overlay: cn(
    `fixed inset-0 ${LAYER.dialog} flex justify-center overflow-y-auto bg-scrim`,
    "items-end md:items-start md:px-4 md:pb-10 md:pt-[16vh]",
    "data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=open]:fade-in-0 data-[state=closed]:fade-out-0 duration-base"
  ),
  wrap: "flex w-full flex-col md:w-[620px] md:max-w-full",
  card: "flex flex-col gap-3 border-border bg-surface-raised font-body text-primary shadow-overlay max-md:rounded-t-[16px] max-md:border-t max-md:px-4 max-md:pb-[calc(12px+env(safe-area-inset-bottom))] max-md:pt-3 md:rounded-[16px] md:border md:p-[18px]",
  field:
    "flex min-h-12 items-center gap-2 rounded-control border-2 border-primary bg-surface-raised py-1.5 pl-3 pr-1.5",
};

interface HostProps {
  mode: QuickMode;
  setMode: (m: QuickMode) => void;
  place: QuickPlace;
  toast: ToastController;
  /** What had focus when it was opened. */
  openerRef: RefObject<HTMLElement | null>;
  /** A task was put in the offline queue. */
  onQueued: () => void;
  reopen: () => void;
}

/** FEAT-24: one opening of the pop-up, and the full form it can grow into. A new opening is a new instance (`key`). */
export default function QuickAddHost({ mode, setMode, place, toast, openerRef, onQueued, reopen }: HostProps) {
  const listId = useId();
  const hintId = useId();
  const userId = useSessionUserId() ?? "";
  const phone = useMediaQuery("(max-width: 767px)");
  const online = useSyncExternalStore(subscribeOnline, () => navigator.onLine, () => true);
  const inset = useKeyboardInset(phone && mode === "quick");
  const field = useRef<HTMLTextAreaElement>(null);
  const live = useRef({ mode, mounted: true });
  live.current.mode = mode;
  useEffect(() => {
    const l = live.current;
    l.mounted = true;
    return () => {
      l.mounted = false;
    };
  }, []);

  // ---- projects # can name: mine and those shared with me, without the archived ones
  const sharing = useSharingEnabled();
  const overview = useProjectsOverview({ enabled: mode !== "closed" });
  const own = useProjects();
  const [made, setMade] = useState<QuickProject[]>([]);
  const all = useMemo(() => {
    const rows = [...(overview.data?.projects ?? []), ...(sharing ? overview.data?.shared ?? [] : [])];
    const listed = rows.map((p) => ({ project_id: p.project_id, title: p.title ?? "", open: Math.max(0, p.total - p.done), archived: p.status === "archived" }));
    return [...listed, ...made.filter((m) => !listed.some((p) => p.project_id === m.project_id)).map((m) => ({ ...m, archived: false }))];
  }, [overview.data, sharing, made]);
  const projects = useMemo<QuickProject[]>(
    () => all.filter((p) => !p.archived && p.title.trim()).map(({ project_id, title, open }) => ({ project_id, title, open })),
    [all]
  );
  const placeProject = place.kind === "project" ? all.find((p) => p.project_id === place.projectId) : undefined;
  // Until the list is here, trust the address; a project that isn't mine to add to is dropped once it is.
  const baseId = place.kind === "project" && (placeProject || !overview.data) ? place.projectId : null;

  // ---- the text
  const [restored] = useState(() => {
    const d = readDraft(userId);
    return d ? { ...d, age: draftAge(Date.now() - d.at) } : null;
  });
  const smart = useSmartText({ projects, defaultToday: place.kind === "today" });
  const { text, parsed } = smart;
  const { replace } = smart;
  useEffect(() => {
    if (restored) replace(restored.state);
  }, [restored, replace]);
  const [description, setDescription] = useState(restored?.description ?? "");
  const [showDraft, setShowDraft] = useState(!!restored);
  /** Shown until the line is changed. */
  const [refused, setRefused] = useState<{ text: string; why: string } | null>(null);
  const problem = refused?.text === text ? refused.why : null;
  const [failed, setFailed] = useState(false);
  const [saved, setSaved] = useState("");
  const [caret, setCaret] = useState(0);

  const projectId = parsed.project?.project_id ?? baseId;
  const projectTitle = parsed.project?.title ?? (baseId ? placeProject?.title || null : null);

  /** The line being saved: closed now, it is a draft again only if the save fails (reopened, it could be sent twice). */
  const sending = useRef<string | null>(null);

  // A page change unmounts this without a close.
  const latest = useRef({ state: smart.state, description });
  latest.current = { state: smart.state, description };
  useEffect(
    () => () => {
      if (live.current.mode === "quick" && sending.current !== latest.current.state.text) saveDraft({ userId, ...latest.current });
    },
    [userId]
  );

  const reset = () => {
    smart.clear();
    setDescription("");
    setShowDraft(false);
    setRefused(null);
    setFailed(false);
  };
  const close = () => {
    if (sending.current === text) clearDraft();
    else saveDraft({ userId, state: smart.state, description });
    setMode("closed");
  };

  // ---- adding
  const create = useQuickCreate();
  const removeTask = useDeleteTask();

  const submit = async (stay: boolean) => {
    if (sending.current !== null || creating || !text.trim()) return;
    const wrong = titleProblem(parsed.title);
    const draft = quickDraft(parsed, { projectId, description });
    if (wrong || !draft) {
      if (wrong) setRefused({ text, why: wrong });
      return;
    }
    const sent = text;
    const typed = { state: smart.state, description };
    const title = parsed.title;
    const line = addedText(title, parsed.due, smart.now);
    const done = (said: string) => {
      clearDraft(sent);
      setSaved(said);
      if (latest.current.state.text === sent) reset();
      if (!live.current.mounted || live.current.mode !== "quick") return;
      if (stay || phone) field.current?.focus();
      else {
        clearDraft();
        setMode("closed");
      }
    };
    setFailed(false);

    if (!navigator.onLine) {
      if (!enqueueQuickTask(userId, draft)) {
        setFailed(true);
        return;
      }
      toast.success(QUICK_COPY.offline);
      done(QUICK_COPY.offline);
      onQueued();
      return;
    }

    sending.current = sent;
    const r = await create(draft);
    sending.current = null;
    if (r.ok) {
      const id = idIn(r.data, "task_id");
      toast.success(
        line,
        undefined,
        id
          ? {
              label: "Undo",
              onAction: () =>
                void settled(removeTask.mutateAsync(id)).then((u) => {
                  if (u.ok) toast.success(`Removed “${title}”`);
                  else if (isUserFacing(u.failure)) toast.failure(u.failure);
                }),
            }
          : undefined
      );
      glowWhenListed(id);
      done(`Added ${title}.`);
    } else if (isUserFacing(r)) {
      setFailed(true);
      // Closed while it was saving: the text is kept as a draft, so say so where it can be seen.
      if (!live.current.mounted || live.current.mode === "closed") {
        if (!readDraft(userId)) saveDraft({ userId, ...typed });
        toast.error(QUICK_COPY.failed, undefined, { label: "Open", onAction: reopen });
      }
    }
  };

  // ---- # suggestions
  const createProject = useCreateProject();
  const [creating, setCreating] = useState(false);
  const [dismissedAt, setDismissedAt] = useState<number | null>(null);
  const [cursor, setCursor] = useState<{ query: string; index: number } | null>(null);
  const projectQuery = overview.data ? projectQueryAt(text, caret, projects, smart.state.kept) : null;
  const tagQuery = smart.tagsKnown && !projectQuery ? tagQueryAt(text, caret, smart.tags, smart.state.kept) : null;
  const query = projectQuery ?? tagQuery;
  const forTag = tagQuery !== null;
  if (!query && dismissedAt !== null) setDismissedAt(null);
  const items = useMemo<Suggestion[]>(() => {
    if (!query || query.start === dismissedAt) return [];
    if (forTag) {
      const here = new Set(parsed.tags.map((t) => tagKey(t.name)));
      return matchTags(query.query, smart.tags)
        .filter((t) => tagKey(t.name) === tagKey(query.query) || !here.has(tagKey(t.name)))
        .slice(0, 5)
        .map((tag) => ({ kind: "tag" as const, tag }));
    }
    const name = online ? newProjectName(query.query, projects) : null;
    return [
      ...matchProjects(query.query, projects).map((project) => ({ kind: "project" as const, project })),
      ...(name ? [{ kind: "create" as const, name }] : []),
    ];
    // eslint-disable-next-line react-hooks/exhaustive-deps -- the query is a new object on every render
  }, [query?.query, query?.start, forTag, dismissedAt, online, projects, smart.tags]);
  const listOpen = items.length > 0;
  // The first match is ready for Enter, unless the whole name is typed already or the only offer is a new project.
  const first = items[0];
  const firstName = first?.kind === "project" ? first.project.title : first?.kind === "tag" ? first.tag.name : null;
  // A bare "+" at the end is no tag yet: Enter still adds the task.
  const ready = firstName !== null && (!forTag || !!query?.query) && firstName.trim().toLowerCase() !== query?.query.trim().toLowerCase();
  const active = cursor && cursor.query === query?.query ? Math.min(cursor.index, items.length - 1) : ready ? 0 : -1;

  const put = (project: QuickProject) => {
    if (query) landAt(smart.pickProject(query, project));
  };
  const landAt = (at: number) => {
    if (!query) return;
    setDismissedAt(query.start);
    setCaret(at);
    setTimeout(() => {
      field.current?.focus();
      field.current?.setSelectionRange(at, at);
    }, 0);
  };
  const pick = async (s: Suggestion) => {
    if (s.kind === "project") return put(s.project);
    if (s.kind === "tag") return query ? landAt(smart.pickTag(query, s.tag.name)) : undefined;
    if (creating) return;
    setCreating(true);
    const color = PROJECT_COLORS[all.length % PROJECT_COLORS.length];
    const r = await settled(createProject.mutateAsync({ title: s.name, color: color.color, colorLabel: color.name }));
    setCreating(false);
    const id = r.ok ? idIn(r.data.data, "project_id") ?? idIn((r.data.data as { project?: unknown } | null)?.project, "project_id") : null;
    if (!id) {
      toast.error(QUICK_COPY.projectFailed);
      return;
    }
    const project = { project_id: id, title: s.name, open: 0 };
    setMade((m) => [...m, project]);
    put(project);
  };

  const onKey = (e: KeyboardEvent<HTMLTextAreaElement>): boolean => {
    if (!listOpen || !query) return false;
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      const step = e.key === "ArrowDown" ? 1 : -1;
      const from = active < 0 && step < 0 ? 0 : active;
      setCursor({ query: query.query, index: (from + step + items.length) % items.length });
      return true;
    }
    if ((e.key === "Enter" || e.key === "Tab") && !e.shiftKey && !e.ctrlKey && !e.metaKey && active >= 0) {
      e.preventDefault();
      void pick(items[active]);
      return true;
    }
    return false;
  };

  // ---- the full form
  const editor = useTaskEditor(toast);
  const switching = useRef(false);
  const cancelled = useRef(false);
  const prefill = useRef({ title: "", description: "", priority: "", due_date: null as string | null, project_id: "", tags: [] as string[] });

  const openDetails = () => {
    if (sending.current !== null || creating) return;
    prefill.current = {
      title: parsed.title,
      description,
      priority: parsed.priority ?? "Medium",
      due_date: dueIso(parsed.due) ?? null,
      project_id: projectId ?? "",
      tags: parsed.tags.map((t) => t.name),
    };
    switching.current = true;
    cancelled.current = false;
    setFailed(false);
    // On a phone it would lie over the form's Create button.
    if (phone) toast.close();
    editor.open({ mode: "create", prefill: prefill.current });
    setMode("details");
  };

  /** The form's values as a line again: the typed one when nothing it says was changed. */
  const lineFrom = (): { state: SmartState; description: string } => {
    const v = editor.formik.values;
    const p = prefill.current;
    const same = v.title === p.title && v.priority === p.priority && (v.due_date || null) === p.due_date && (v.project_id ?? "") === p.project_id && sameTags(v.tags ?? [], p.tags);
    if (same) return { state: smart.state, description: v.description };
    const chosen = v.project_id && v.project_id !== baseId ? all.find((x) => x.project_id === v.project_id) : undefined;
    const line = buildLine({ title: v.title, due_date: v.due_date || null, priority: v.priority, projectTitle: chosen?.title ?? null, tags: v.tags });
    return {
      state: { ...EMPTY_SMART, text: line.text, kept: line.kept, noDate: !v.due_date, pickedProjectId: chosen?.project_id ?? null, madeTags: v.tags ?? [] },
      description: v.description,
    };
  };

  const back = () => {
    const line = lineFrom();
    smart.replace(line.state);
    setDescription(line.description);
    cancelled.current = true;
    switching.current = true;
    setMode("quick");
    editor.close();
  };
  const cancelDetails = () => {
    saveDraft({ userId, ...lineFrom() });
    cancelled.current = true;
    editor.close();
    setMode("closed");
  };
  // Saved: the editor closed itself.
  useEffect(() => {
    if (mode !== "details" || editor.isOpen || cancelled.current) return;
    clearDraft();
    setMode("closed");
  }, [mode, editor.isOpen, setMode]);

  const returnFocus = () => {
    const el = openerRef.current;
    if (el && el !== document.body && el.isConnected) el.focus();
  };
  const wasDetails = useRef(false);
  useEffect(() => {
    if (mode === "closed" && wasDetails.current) setTimeout(returnFocus, 0);
    wasDetails.current = mode === "details";
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode]);

  // The pop-up is gone at once when it turns into the form: no scrim fading out behind the other.
  if (mode === "details") {
    return <TaskEditorDialog editor={editor} projects={own.data ?? []} fromQuickAdd={{ onBack: back, onCancel: cancelDetails }} />;
  }

  const empty = !text.trim();
  return (
    <Dialog open={mode === "quick"} onOpenChange={(o) => !o && close()}>
      <DialogContent
        overlayClassName={C.overlay}
        overlayProps={{ style: inset ? { paddingBottom: inset } : undefined }}
        className={C.wrap}
        aria-describedby={undefined}
        onOpenAutoFocus={(e) => {
          e.preventDefault();
          switching.current = false;
          const el = field.current;
          el?.focus();
          el?.setSelectionRange(el.value.length, el.value.length);
        }}
        onCloseAutoFocus={(e) => {
          e.preventDefault();
          if (!switching.current) returnFocus();
        }}
        onEscapeKeyDown={(e) => {
          if (!listOpen || !query) return;
          e.preventDefault();
          setDismissedAt(query.start);
        }}
      >
        <div className={C.card}>
          <DialogTitle className="sr-only">{QUICK_COPY.label}</DialogTitle>
          <DialogDescription className="sr-only">{QUICK_COPY.keys}</DialogDescription>

          {showDraft && restored && !empty ? (
            <p className="text-xs leading-5 text-secondary">
              {restored.age} ·{" "}
              <button
                type="button"
                className="relative text-primary underline underline-offset-2 before:absolute before:-inset-x-2 before:-inset-y-3 before:content-[''] focus-visible:[outline-style:solid] focus-visible:outline-2 focus-visible:outline-focus-ring"
                onClick={() => {
                  clearDraft();
                  reset();
                  field.current?.focus();
                }}
              >
                Clear
              </button>
            </p>
          ) : null}

          <div className="relative flex flex-col gap-2 max-md:order-2">
            {listOpen ? (
              <div className="contents max-md:block">
                <ProjectSuggestions id={listId} items={items} query={query?.query ?? ""} active={active} onPick={(s) => void pick(s)} />
              </div>
            ) : null}
            <div className={C.field}>
              <Plus aria-hidden="true" strokeWidth={2} className="size-[18px] shrink-0 text-secondary" />
              <SmartField
                ref={field}
                className="flex-1"
                smart={smart}
                aria-label={QUICK_COPY.label}
                aria-describedby={hintId}
                placeholder={QUICK_COPY.placeholder}
                readOnly={creating}
                aria-invalid={problem ? true : undefined}
                role="combobox"
                aria-autocomplete="list"
                aria-expanded={listOpen}
                aria-controls={listOpen ? listId : undefined}
                aria-activedescendant={listOpen && active >= 0 ? optionId(listId, active) : undefined}
                onKey={onKey}
                onCaret={setCaret}
                onEnter={({ shift, mod }) => (mod ? openDetails() : void submit(shift))}
              />
              <Button variant="ghost" size="icon" className="md:hidden" aria-label={QUICK_COPY.details} onClick={openDetails}>
                <Maximize2 aria-hidden="true" strokeWidth={2} className="!size-4" />
              </Button>
            </div>
          </div>

          <div className="flex flex-col gap-1.5 max-md:order-1">
            {empty ? (
              <p className="text-sm leading-5 text-secondary">
                {phone && saved ? (
                  QUICK_COPY.next
                ) : (
                  <>
                    Try <b className="text-primary">{QUICK_COPY.try}</b>
                  </>
                )}
              </p>
            ) : (
              <QuickPreview smart={smart} projectLabel={projectTitle ?? (baseId ? "This project" : QUICK_COPY.noProject)} />
            )}
            <QuickNotes smart={smart} />
            {description.trim() ? <p className="text-xs leading-5 text-secondary">{QUICK_COPY.withDescription}</p> : null}
            {problem ? (
              <p role="alert" className="text-sm leading-5 text-error">
                {problem}
              </p>
            ) : null}
            {failed ? (
              <p role="alert" className="flex flex-wrap items-center gap-x-2 text-sm leading-5 text-error">
                {QUICK_COPY.failed}
                <Button variant="ghost" size="sm" onClick={() => void submit(false)}>
                  Try again
                </Button>
              </p>
            ) : null}
            {online ? null : <p role="status" className="text-xs leading-5 text-primary">{QUICK_COPY.offline}</p>}
            <p id={hintId} className={cn("text-xs leading-5 text-secondary", !(baseId && projectTitle && !parsed.project) && "sr-only")}>
              {baseId && projectTitle && !parsed.project ? `Adding to #${placeProject?.title}. Type # to pick another project.` : `Type # to pick ${parsed.project ? "another" : "a"} project.`}
              {smart.tagsKnown ? " Type + to add a tag." : ""}
            </p>
          </div>

          <div className="hidden items-center justify-between gap-2 md:flex">
            <span aria-hidden="true" className="text-xs leading-5 text-secondary">
              {QUICK_COPY.keys}
            </span>
            <Button variant="secondary" size="sm" className="min-h-11" onClick={openDetails} aria-keyshortcuts="Control+Enter Meta+Enter">
              <Maximize2 aria-hidden="true" strokeWidth={2} className="!size-3.5" />
              {QUICK_COPY.details}
              <span aria-hidden="true" className="text-xs font-medium text-secondary">
                Ctrl+Enter
              </span>
            </Button>
          </div>
          <QuickLive smart={smart} projectTitle={projectTitle} saved={saved} />
        </div>
        <InnerToast toast={toast} />
      </DialogContent>
    </Dialog>
  );
}

/** Above the sheet on a phone, under the card on a computer; inside the dialog, so its Undo can be reached. */
function InnerToast({ toast }: { toast: ToastController }) {
  const { toast: content, exiting, id } = useSyncExternalStore(toast.subscribe, toast.getSnapshot, toast.getSnapshot);
  if (!content) return null;
  return (
    <div data-toast-region="" className="flex justify-center max-md:order-first max-md:px-4 max-md:pb-3 md:pt-3">
      <ToastView key={id} toast={content} exiting={exiting} onAction={toast.act} onPause={toast.pause} onResume={toast.resume} />
    </div>
  );
}
