"use client";
import * as React from "react";
import { useRouter } from "next/navigation";
import { useQueryClient } from "@tanstack/react-query";
import { ArrowDown, ArrowLeft, X } from "lucide-react";
import { taskHref } from "@/app/components/search/searchModel";
import { Button } from "@/app/components/ui/button";
import { ToastView } from "@/app/components/ui/toast";
import type { CommentFilter } from "@/app/contracts/enums";
import type { CommentFile } from "@/app/contracts/files";
import type { TaskComment } from "@/app/contracts/responses";
import { useNow } from "@/hooks/useNow";
import { useToastController } from "@/hooks/useToastController";
import { isUserFacing } from "@/lib/apiClient";
import { outbox, type UnsentComment } from "@/lib/commentOutbox";
import { filesAdded, oneLine } from "@/lib/commentLine";
import { COMMENT_COPY, COMMENT_TIMING, commentHref, emptyText, othersOf, timeline, whereText } from "@/lib/comments";
import { closeComments, neighbourTask, openComments, rowOf, type OpenComments } from "@/lib/commentsPanel";
import { sendComment, useCommentActions, useTaskTimeline, useUnsent } from "@/lib/query/comments";
import { useSessionUserId } from "@/lib/query/queries";
import { failureOf } from "@/lib/query/unwrap";
import { cn } from "@/lib/utils";
import { Composer, type NewComment } from "./Composer";
import { ActivityLine, ChangesButton, CommentCard, DayLine, NewLine, UnsentCard, type Flash } from "./TimelineItems";

/** This close to the end counts as being there: a new comment scrolls into view. */
const NEAR_END = 80;
/** Scrolling up to here brings the earlier ones. */
const NEAR_TOP = 60;

/** FEAT-29: one task's comments and history. `phone`: its own page, with "←" and the box above the keyboard. */
export default function CommentsPanel({ target, phone }: { target: OpenComments; phone: boolean }) {
  const { taskId } = target;
  const me = useSessionUserId() ?? "";
  const qc = useQueryClient();
  const router = useRouter();
  const now = useNow();
  const toast = useToastController();
  const { query, loadEarlier, loadingEarlier } = useTaskTimeline(taskId, target.commentId);
  const actions = useCommentActions(taskId);
  const unsent = useUnsent(taskId);
  const data = query.data;

  const root = React.useRef<HTMLDivElement>(null);
  const scroller = React.useRef<HTMLDivElement>(null);
  const box = React.useRef<HTMLTextAreaElement>(null);
  const [expanded, setExpanded] = React.useState(false);
  const [editing, setEditing] = React.useState<string | null>(null);
  const [refill, setRefill] = React.useState<{ text: string; files: readonly CommentFile[]; n: number } | null>(null);
  const [flash, setFlash] = React.useState<{ id: string; how: Flash } | null>(null);
  const [below, setBelow] = React.useState(0);
  const [said, setSaid] = React.useState("");

  const comments = React.useMemo(() => data?.comments ?? [], [data]);
  const fresh = comments.filter((c) => c.unread);
  const others = data ? othersOf(data.task.people, me) : [];
  const personal = !!data && others.length === 0;
  const filter: CommentFilter = personal ? "all" : (data?.filter ?? "all");
  const entries = React.useMemo(
    () =>
      data
        ? timeline({
            comments: data.comments,
            activity: data.activity,
            earlier: data.earlier,
            filter,
            expanded,
            firstNew: data.comments.find((c) => c.unread)?.id ?? null,
            newCount: data.comments.filter((c) => c.unread).length,
            me,
            now,
          })
        : [],
    [data, filter, expanded, me, now]
  );

  // ------------------------------------------------------------ where it is scrolled

  const atEnd = React.useRef(true);
  const lastTop = React.useRef(0);
  const toEnd = React.useCallback((smooth = false) => {
    const el = scroller.current;
    if (!el) return;
    const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    el.scrollTo({ top: el.scrollHeight, behavior: smooth && !calm ? "smooth" : "auto" });
    setBelow(0);
  }, []);

  /** The opening this panel has already placed: on the linked comment, the "2 NEW" line, or the end. */
  const placed = React.useRef(0);
  const looked = React.useRef(0);
  React.useLayoutEffect(() => {
    const el = scroller.current;
    if (!data || !el || placed.current === target.n) return;
    const wanted = target.commentId;
    const card = wanted ? el.querySelector<HTMLElement>(`[data-comment-id="${CSS.escape(wanted)}"]`) : null;
    // A copy from earlier is on screen: what is new, or the comment asked for, comes with the answer.
    if (!card && (loadingEarlier || (query.isFetching && !query.isFetchedAfterMount) || (wanted && query.isFetching))) return;
    if (wanted && !card && data.earlier > 0 && looked.current !== target.n) {
      looked.current = target.n;
      void loadEarlier(wanted);
      return;
    }
    placed.current = target.n;
    if (card) {
      card.scrollIntoView({ block: "center" });
      card.focus({ preventScroll: true });
      setFlash({ id: wanted!, how: "strong" });
    } else {
      const line = el.querySelector<HTMLElement>("[data-new-line]");
      if (line) el.scrollTop += line.getBoundingClientRect().top - el.getBoundingClientRect().top - 48;
      else el.scrollTop = el.scrollHeight;
      if (wanted) {
        toast.show({ title: COMMENT_COPY.commentGone, tone: "warning" });
        root.current?.focus({ preventScroll: true });
      }
    }
    atEnd.current = el.scrollHeight - el.scrollTop - el.clientHeight < NEAR_END;
    lastTop.current = el.scrollTop;
  }, [data, target.n, target.commentId, query.isFetching, query.isFetchedAfterMount, loadEarlier, loadingEarlier, toast]);

  // Ready to type; on a phone that would bring the keyboard up before anything was read.
  const ready = !!data;
  const wantsBox = !phone && !target.commentId;
  React.useEffect(() => {
    if (ready && wantsBox) box.current?.focus({ preventScroll: true });
  }, [ready, wantsBox, target.n]);

  const flashId = flash?.how === "strong" ? flash.id : null;
  React.useEffect(() => {
    if (!flashId) return;
    const t = window.setTimeout(() => setFlash({ id: flashId, how: "soft" }), COMMENT_TIMING.flashMs);
    return () => window.clearTimeout(t);
  }, [flashId]);

  // Earlier ones were put in front: keep what was being read in place. New ones at the end: follow, or say so.
  const before = React.useRef<{ first?: string; last?: string; height: number; ids: ReadonlySet<string> }>({ height: 0, ids: new Set() });
  React.useLayoutEffect(() => {
    const el = scroller.current;
    if (!el || !data || placed.current !== target.n) return;
    const was = before.current;
    const first = comments[0]?.id;
    const last = comments[comments.length - 1];
    if (was.ids.size && first !== was.first && was.first && comments.some((c) => c.id === was.first)) el.scrollTop += el.scrollHeight - was.height;
    else if (was.ids.size && last && last.id !== was.last) {
      const arrived = comments.slice(comments.findIndex((c) => c.id === was.last) + 1).filter((c) => !was.ids.has(c.id));
      const theirs = arrived.filter((c) => c.user_id !== me);
      if (arrived.length && (atEnd.current || theirs.length === 0)) toEnd(true);
      else if (theirs.length) setBelow((n) => n + theirs.length);
      if (theirs.length) setSaid(theirs.map((c) => `${c.username} commented: ${oneLine(c.body, c.mentions, me) || filesAdded(c.files.length)}`).join(". "));
    }
    before.current = { first, last: last?.id, height: el.scrollHeight, ids: new Set(comments.map((c) => c.id)) };
  }, [data, comments, entries, me, toEnd, target.n]);

  const unsentCount = unsent.length;
  React.useLayoutEffect(() => {
    if (unsentCount) toEnd();
  }, [unsentCount, toEnd]);

  const more = React.useCallback(async () => {
    if (!(await loadEarlier())) toast.show({ title: "Couldn't load the earlier comments", tone: "error" });
  }, [loadEarlier, toast]);

  const onScroll = () => {
    const el = scroller.current;
    if (!el) return;
    atEnd.current = el.scrollHeight - el.scrollTop - el.clientHeight < NEAR_END;
    if (atEnd.current) setBelow(0);
    if (el.scrollTop < lastTop.current && el.scrollTop < NEAR_TOP && data?.earlier && !loadingEarlier) void more();
    lastTop.current = el.scrollTop;
  };

  // ------------------------------------------------------------ seen

  const lastNew: TaskComment | undefined = fresh[fresh.length - 1];
  const templateId = data?.task.template_id ?? null;
  const lastNewId = lastNew?.id;
  // "1 new comment" under what is on screen: not seen until it is scrolled to.
  const unseen = below > 0;
  React.useEffect(() => {
    if (!lastNewId || unseen) return;
    let timer = 0;
    const start = () => {
      window.clearTimeout(timer);
      const last = comments.find((c) => c.id === lastNewId);
      if (!document.hidden && last) timer = window.setTimeout(() => void actions.markRead(last, templateId), COMMENT_TIMING.readMs);
    };
    start();
    document.addEventListener("visibilitychange", start);
    return () => {
      window.clearTimeout(timer);
      document.removeEventListener("visibilitychange", start);
    };
    // Only when the newest unread one changes: a refetch must not start the two seconds again.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lastNewId, unseen, actions, templateId]);

  // ------------------------------------------------------------ what can be done

  const failed = React.useCallback(
    (error: unknown, title: string, retry?: () => void) => {
      if (isUserFacing(failureOf(error))) toast.show({ title, tone: "error", ...(retry ? { action: { label: "Retry", onAction: retry } } : {}) });
    },
    [toast]
  );
  const send = (c: NewComment) => {
    void sendComment(qc, me, { ...c, id: crypto.randomUUID(), taskId, created_at: new Date().toISOString(), state: "sending" });
    atEnd.current = true;
  };
  const restore = (c: TaskComment) =>
    void actions.restore(c.id).catch((e: unknown) => failed(e, COMMENT_COPY.restoreFailed, failureOf(e).status === 409 ? undefined : () => restore(c)));
  const remove = (c: TaskComment) =>
    void actions.remove(c).then(
      () =>
        toast.show(
          { title: personal ? COMMENT_COPY.noteDeleted : COMMENT_COPY.deleted, tone: "success", action: { label: "Undo", onAction: () => restore(c) } },
          { displayMs: COMMENT_TIMING.undoMs }
        ),
      (e: unknown) => failed(e, COMMENT_COPY.deleteFailed, () => remove(c))
    );
  const copy = async (c: TaskComment) => {
    try {
      await navigator.clipboard.writeText(window.location.origin + commentHref(data?.task.project_id ?? null, taskId, c.id));
      toast.show({ title: COMMENT_COPY.copied, tone: "success" });
    } catch {
      toast.show({ title: COMMENT_COPY.copyFailed, tone: "error" });
    }
  };
  const editUnsent = (c: UnsentComment) => {
    outbox.drop(me, c.id);
    const typed = box.current?.value.trim();
    setRefill((r) => ({ text: typed && c.body ? `${c.body}\n${typed}` : typed || c.body, files: c.files ?? [], n: (r?.n ?? 0) + 1 }));
    box.current?.focus();
  };
  const openTask = () => {
    const { openTask: open } = target;
    const row = rowOf(taskId)?.querySelector<HTMLElement>("[data-row-open]");
    if (phone) closeComments();
    if (open) open();
    else if (row) row.click();
    else router.push(taskHref({ task_id: taskId, project_id: data?.task.project_id ?? null, template_id: templateId }));
  };
  const editLast = () => {
    const last = comments.findLast((c) => c.user_id === me);
    if (last) setEditing(last.id);
  };
  const endEdit = (c: TaskComment, on: boolean) => {
    setEditing(on ? c.id : null);
    if (!on) box.current?.focus();
  };

  const onKeyDown = (e: React.KeyboardEvent<HTMLElement>) => {
    const el = e.target as HTMLElement;
    // A menu or a pop-up of the panel, drawn elsewhere on the page.
    if (!e.currentTarget.contains(el)) return;
    if (e.key === "Escape") {
      e.preventDefault();
      e.stopPropagation();
      return closeComments();
    }
    if (el.closest("input, textarea, select, [contenteditable=true]") || e.ctrlKey || e.metaKey || e.altKey) return;
    const by = e.key === "j" ? 1 : e.key === "k" ? -1 : null;
    const next = by && neighbourTask(taskId, by);
    if (next) {
      e.preventDefault();
      openComments({ taskId: next });
    }
  };

  // ------------------------------------------------------------ drawing

  const title = data?.task.title ?? target.title ?? "";
  const mayDelete = !!data?.task.people.some((p) => p.user_id === me && p.role === "owner");
  const gone = query.isError && !data;
  const notThere = gone && failureOf(query.error).status === 404;
  const empty = !!data && comments.length === 0 && unsentCount === 0;
  const myName = data?.task.people.find((p) => p.user_id === me)?.username ?? "You";

  return (
    // eslint-disable-next-line jsx-a11y/no-noninteractive-element-interactions -- Esc closes the panel, J and K move between tasks
    <section ref={root} data-comments-panel="" aria-label={`${personal ? COMMENT_COPY.panelPersonal : COMMENT_COPY.panel}: ${title}`} tabIndex={-1} onKeyDown={onKeyDown} className="relative flex h-full min-h-0 flex-col bg-surface-raised text-primary outline-none">
      <header className="shrink-0 border-b border-border px-4 pb-3 pt-2">
        <div className="flex items-center gap-1">
          {phone ? (
            <Button variant="ghost" size="icon" aria-label={COMMENT_COPY.back} onClick={closeComments} className="-ml-2.5">
              <ArrowLeft aria-hidden="true" strokeWidth={2} />
            </Button>
          ) : null}
          <p className="flex-1 text-xs font-bold uppercase leading-4 tracking-[.06em] text-secondary">{personal ? COMMENT_COPY.panelPersonal : COMMENT_COPY.panel}</p>
          <Button variant="ghost" size="sm" onClick={openTask} disabled={gone}>
            {COMMENT_COPY.openTask}
          </Button>
          {phone ? null : (
            <Button variant="ghost" size="icon" aria-label={COMMENT_COPY.close} title={`${COMMENT_COPY.close} (Esc)`} onClick={closeComments} className="-mr-2.5">
              <X aria-hidden="true" strokeWidth={2} />
            </Button>
          )}
        </div>
        <h2 className="line-clamp-2 font-heading text-lg leading-6 [font-weight:var(--w-heading)] [overflow-wrap:anywhere]">{title}</h2>
        {data ? <p className="text-xs leading-4 text-secondary">{whereText(data.task.project_title, data.task.people, me)}</p> : null}
        {data && !personal ? <FilterRadios value={filter} onChange={actions.setFilter} /> : null}
      </header>

      <div className="relative min-h-0 flex-1">
        <div ref={scroller} onScroll={onScroll} className="relative h-full overflow-y-auto overscroll-contain px-4 py-4">
          {gone ? (
            <div role="alert" className="flex flex-col items-start gap-2 text-sm leading-5">
              <p className="font-bold">{notThere ? COMMENT_COPY.gone : "Couldn't load the comments"}</p>
              <p className="text-secondary">{notThere ? COMMENT_COPY.goneBody : "Check your connection and try again."}</p>
              {notThere ? null : (
                <Button variant="secondary" size="sm" disabled={query.isFetching} onClick={() => void query.refetch()}>
                  {COMMENT_COPY.tryAgain}
                </Button>
              )}
            </div>
          ) : !data ? (
            <Loading />
          ) : (
            <>
              {data.earlier > 0 ? (
                <div className="flex justify-center pb-4">
                  <Button variant="secondary" size="sm" disabled={loadingEarlier} aria-busy={loadingEarlier || undefined} onClick={() => void more()}>
                    {loadingEarlier ? "Loading…" : `Show ${data.earlier} earlier`}
                  </Button>
                </div>
              ) : null}
              {entries.length || unsentCount ? (
                <div
                  role="feed"
                  aria-label={personal ? "Notes and activity" : "Comments and activity"}
                  aria-busy={loadingEarlier}
                  className="relative flex flex-col gap-3 before:absolute before:inset-y-1 before:left-[13px] before:w-0.5 before:bg-border before:content-['']"
                >
                  {entries.map((e) =>
                    e.type === "day" ? (
                      <DayLine key={e.key} label={e.label} />
                    ) : e.type === "new" ? (
                      <NewLine key={e.key} count={e.count} />
                    ) : e.type === "changes" ? (
                      <ChangesButton key={e.key} count={e.count} expanded={expanded} onToggle={() => setExpanded((x) => !x)} />
                    ) : e.type === "activity" ? (
                      <ActivityLine key={e.key} words={e.words} at={e.item.created_at} now={now} />
                    ) : (
                      <CommentCard
                        key={e.key}
                        comment={e.item}
                        me={me}
                        people={data.task.people}
                        projectTitle={data.task.project_title}
                        occurrence={data.task.occurrence_date}
                        flash={flash?.id === e.item.id ? flash.how : null}
                        now={now}
                        canDelete={e.item.user_id === me || mayDelete}
                        showPrivate={!personal}
                        editing={editing === e.item.id}
                        onEdit={(on) => endEdit(e.item, on)}
                        onSave={(body, mentions) =>
                          actions.edit(e.item.id, body, mentions).catch((error: unknown) => {
                            failed(error, COMMENT_COPY.editFailed);
                            throw error;
                          })
                        }
                        onDelete={() => remove(e.item)}
                        onCopy={() => void copy(e.item)}
                      />
                    )
                  )}
                  {unsent.map((c) => (
                    <UnsentCard key={c.id} item={c} people={data.task.people} me={me} myName={myName} onRetry={() => void sendComment(qc, me, { ...c, retried: false })} onEdit={() => editUnsent(c)} onDrop={() => outbox.drop(me, c.id)} />
                  ))}
                </div>
              ) : null}
              {empty ? (
                <div className="px-2 py-8 text-center">
                  <p className="text-base font-bold leading-6">{personal ? COMMENT_COPY.emptyPersonalTitle : COMMENT_COPY.emptyTitle}</p>
                  <p className="text-sm leading-5 text-secondary">{personal ? COMMENT_COPY.emptyPersonal : emptyText(data.task.people, me)}</p>
                </div>
              ) : null}
            </>
          )}
        </div>
        {below > 0 ? (
          <div className="pointer-events-none absolute inset-x-0 bottom-3 flex justify-center">
            <Button size="sm" onClick={() => toEnd(true)} className="pointer-events-auto rounded-full shadow-raised">
              <ArrowDown aria-hidden="true" strokeWidth={2} />
              {below === 1 ? "1 new comment" : `${below} new comments`}
            </Button>
          </div>
        ) : null}
        <PanelToast controller={toast} />
      </div>

      {data ? <Composer key={taskId} ref={box} task={data.task} me={me} phone={phone} onSend={send} onEditLast={editLast} onEscape={() => root.current?.focus()} refill={refill} /> : null}
      <p role="status" className="sr-only">
        {said}
      </p>
    </section>
  );
}

/** All · Comments only. Kept with my account, for every task. */
function FilterRadios({ value, onChange }: { value: CommentFilter; onChange: (f: CommentFilter) => void }) {
  const name = React.useId();
  return (
    <div role="radiogroup" aria-label={COMMENT_COPY.show} className="mt-2 inline-flex rounded-control border border-border-strong p-0.5">
      {(["all", "comments"] as const).map((f) => (
        <label
          key={f}
          className={cn(
            "relative inline-flex min-h-8 cursor-pointer items-center rounded-control px-3 text-xs font-bold leading-4 before:absolute before:inset-x-0 before:-inset-y-1.5 before:content-['']",
            "has-[:focus-visible]:[outline-style:solid] has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-focus-ring",
            value === f ? "bg-surface-sunken text-primary" : "text-secondary hover:text-primary"
          )}
        >
          <input type="radio" name={name} checked={value === f} onChange={() => onChange(f)} className="sr-only" />
          {f === "all" ? COMMENT_COPY.all : COMMENT_COPY.commentsOnly}
        </label>
      ))}
    </div>
  );
}

/** The panel's own messages sit above its box, never on it. */
function PanelToast({ controller }: { controller: ReturnType<typeof useToastController> }) {
  const { toast, exiting, id } = React.useSyncExternalStore(controller.subscribe, controller.getSnapshot, controller.getSnapshot);
  if (!toast) return null;
  return (
    <div data-toast-region="" className="pointer-events-none absolute inset-x-3 bottom-3 flex justify-center">
      <ToastView key={id} toast={toast} exiting={exiting} onAction={() => controller.act()} onPause={controller.pause} onResume={controller.resume} />
    </div>
  );
}

function Loading() {
  return (
    <div role="status" aria-label="Loading comments" className="flex flex-col gap-3">
      {[64, 88, 64].map((h, i) => (
        <span key={i} aria-hidden="true" style={{ height: h }} className="ml-10 animate-pulse rounded-control bg-surface-sunken motion-reduce:animate-none" />
      ))}
    </div>
  );
}
