"use client";
import { useEffect, useLayoutEffect, useMemo, useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import { CalendarDays, Check, Ellipsis, Flag, FolderInput, Link2, Star, Tag as TagIcon, Trash2, UserPlus, X, type LucideIcon } from "lucide-react";
import { Popover, PopoverAnchor, PopoverContent } from "@/app/components/shadcn/popover";
import { rowsForTab } from "@/app/components/projects/projectCopy";
import { SORT_PHONE_QUERY } from "@/app/components/sort/SortControl";
import { ChoiceList, type TableProject } from "@/app/components/table/TableEditors";
import { isTeamProject } from "@/app/components/tasks/assignee";
import { Button } from "@/app/components/ui/button";
import { ConfirmDialog, Sheet, TRASH_NOTE } from "@/app/components/ui/overlay";
import { useMediaQuery } from "@/hooks/useMediaQuery";
import {
  ACTION_LABELS,
  BULK_ACTIONS,
  BULK_COPY,
  assignTarget,
  assignedText,
  deleteLabel,
  deleteRepeatNote,
  deleteTitle,
  deletedText,
  doneText,
  movedText,
  planDelete,
  planDone,
  planDue,
  planMove,
  planTags,
  priorityText,
  selectAllText,
  starText,
  starTo,
  tagsText,
  toolbarLabel,
  type BulkAction,
} from "@/lib/bulk";
import { assignItem, deleteItem, doneItem, dueItem, moveItem, priorityItem, starItem, tagsItem } from "@/lib/query/bulk";
import { useChatMembers } from "@/lib/query/chat";
import { useProjectsOverview, useSessionUserId } from "@/lib/query/queries";
import { useTags } from "@/lib/query/tags";
import { failureOf } from "@/lib/query/unwrap";
import { useSharingEnabled } from "@/lib/sharing";
import { KEY_OF_BULK, MORE_BULK_KEYS, selectedText } from "@/lib/bulkSelect";
import { keyText, keysNow } from "@/lib/shortcutStore";
import { tasksText } from "@/lib/tags";
import { cn } from "@/lib/utils";
import { AssignPanel, DuePanel, MovePanel, PriorityPanel, TagsPanel } from "./BulkPanels";
import { orderChoices } from "./orderChoices";
import { useBulkActions } from "./useBulkActions";
import type { BulkApi } from "./useBulkSelect";

const ICONS: Record<BulkAction, LucideIcon> = { done: Check, due: CalendarDays, priority: Flag, tags: TagIcon, star: Star, move: FolderInput, assign: UserPlus, order: Link2, delete: Trash2 };
/** Done, Star and Delete act at once (Delete asks first); the others open a panel. */
type Panel = "due" | "priority" | "tags" | "move" | "assign" | "order" | "more";
const isPanel = (a: BulkAction): a is Exclude<Panel, "more"> => a !== "done" && a !== "star" && a !== "delete";

/** How much fits: every action, all but two, the first three, or two and a second line. */
type Tier = "full" | "wide" | "mid" | "small";
const IN_BAR: Record<Tier, readonly BulkAction[]> = { full: BULK_ACTIONS, wide: BULK_ACTIONS.filter((a) => a !== "star" && a !== "order"), mid: ["done", "due", "priority"], small: ["done", "due"] };
/** The key of an action now; P and T only while none of mine has them. */
function bulkKey(a: BulkAction): string | undefined {
  const mine = KEY_OF_BULK[a];
  if (mine) return keyText(mine) ?? undefined;
  const own = Object.entries(MORE_BULK_KEYS).find(([, x]) => x === a)?.[0].toUpperCase();
  const { keys, shortcuts, keyboard } = keysNow();
  return own && keyboard && shortcuts.single && !Object.entries(keys).some(([id, k]) => k === own && !id.startsWith("tl")) ? own : undefined;
}
const PANEL = "max-h-[var(--radix-popover-content-available-height)] overflow-y-auto rounded-card border-border bg-surface-raised p-1.5 text-primary shadow-overlay";

/** FEAT-28: the action bar in place of the list's header while tasks are being selected. */
export default function BulkBar({ api }: { api: BulkApi }) {
  const { picked, rows, busy, archived, bar } = api;
  const n = picked.length;
  const all = rows.length > 0 && n === rows.length;
  const me = useSessionUserId() ?? "";
  const sharing = useSharingEnabled();
  const phone = useMediaQuery(SORT_PHONE_QUERY);
  const { tags, known } = useTags();
  const run = useBulkActions(api);
  // When the mode started or the last action ran is close enough for the words; a panel reads the clock when it opens.
  const [now, setNow] = useState(() => new Date());

  const root = useRef<HTMLDivElement>(null);
  const [tier, setTier] = useState<Tier>("small");
  useLayoutEffect(() => {
    const el = root.current;
    if (!el) return;
    const read = () => setTier(el.clientWidth >= 1040 ? "full" : el.clientWidth >= 940 ? "wide" : el.clientWidth >= 560 ? "mid" : "small");
    read();
    const ro = new ResizeObserver(read);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const [panel, setPanel] = useState<Panel | null>(null);
  const [asking, setAsking] = useState(false);
  const anchor = useRef<HTMLElement | null>(null);
  if (panel && !n) setPanel(null);

  // ---------------------------------------------------------------- what can be done

  const hidden: readonly BulkAction[] = [...(sharing ? [] : (["move", "assign", "order"] as const)), ...(archived ? (["move"] as const) : []), ...(known ? [] : (["tags"] as const))];
  const actions = BULK_ACTIONS.filter((a) => !hidden.includes(a));
  const inBar = actions.filter((a) => IN_BAR[tier].includes(a));
  const rest = actions.filter((a) => !inBar.includes(a));

  const overview = useProjectsOverview({ enabled: sharing && !archived });
  const targets = useMemo<TableProject[]>(() => {
    if (!overview.data) return [];
    const { projects, shared } = overview.data;
    return [...rowsForTab(projects, "active"), ...rowsForTab(shared, "active")].map((r) => ({ project_id: r.project_id, title: r.title?.trim() || "Untitled project", color: r.color }));
  }, [overview.data]);

  const maybe = assignTarget(picked);
  const members = useChatMembers(maybe.projectId ?? undefined, { enabled: sharing && n > 0 });
  const target = assignTarget(picked, members.data ? isTeamProject(members.data) : undefined);

  const toStar = starTo(picked);
  const deletes = planDelete(picked);
  const labelOf = (a: BulkAction): string =>
    a === "star" && !toStar ? `Unstar${n ? ` ${n}` : ""}` : a === "delete" ? deleteLabel(deletes.todo.length, n) : a === "due" && tier === "small" ? "Due" : ACTION_LABELS[a];
  const off = (a: BulkAction) => !n || (a === "assign" && !target.projectId);

  // ------------------------------------------------------------------------ acting

  const close = () => setPanel(null);
  const act = (a: BulkAction, from?: HTMLElement | null) => {
    if (busy || !actions.includes(a)) return;
    if (!n) return api.say(BULK_COPY.selectFirst);
    if (isPanel(a)) {
      const own = root.current?.querySelector<HTMLElement>(`[data-action="${a}"]`);
      anchor.current = from ?? own ?? root.current?.querySelector<HTMLElement>('[data-action="more"]') ?? root.current;
      setNow(new Date());
      setPanel((p) => (p === a ? null : a));
      return;
    }
    close();
    if (a === "done") {
      const p = planDone(picked);
      void run({ items: p.todo.map(doneItem), said: doneText, why: p.why, keep: { ids: [] }, done: true, unlink: true });
    } else if (a === "star") {
      const todo = picked.filter((t) => !!t.starred !== toStar);
      void run({ items: todo.map((t) => starItem(t, toStar)), said: (k) => starText(k, toStar) });
    } else if (!deletes.todo.length) {
      api.settle(deletes.left.map((t) => t.task_id), "locked");
      api.toast?.error("You can’t delete these tasks", BULK_COPY.deleteOthers);
    } else {
      setNow(new Date());
      setAsking(true);
    }
  };
  const latest = useRef(act);
  useLayoutEffect(() => {
    latest.current = act;
  });
  useEffect(() => {
    bar.current = (a) => latest.current(a);
    return () => {
      bar.current = null;
    };
  }, [bar]);

  const panelOf = (p: Panel): { title: string; width: string; body: ReactNode } => {
    const titled = !phone;
    switch (p) {
      case "due": {
        const plan = planDue(picked);
        return {
          title: `Move ${tasksText(plan.todo.length)} to`,
          width: "w-[300px]",
          body: (
            <DuePanel
              plan={plan}
              now={now}
              title={titled}
              onPick={(to) => {
                close();
                void run({ items: plan.todo.flatMap((t) => dueItem(t, to.due(t)) ?? []), said: to.said, why: plan.why });
              }}
            />
          ),
        };
      }
      case "priority":
        return {
          title: `Set priority for ${n}`,
          width: "w-[240px]",
          body: (
            <PriorityPanel
              tasks={picked}
              title={titled}
              onPick={(to) => {
                close();
                void run({ items: picked.filter((t) => t.priority !== to).map((t) => priorityItem(t, to)), said: (k) => priorityText(k, to) });
              }}
            />
          ),
        };
      case "tags":
        return {
          title: `Tags on ${tasksText(n)}`,
          width: "w-[300px]",
          body: (
            <TagsPanel
              tasks={picked}
              tags={tags}
              title={titled}
              onCancel={close}
              onApply={(change) => {
                close();
                const plan = planTags(picked, change, tags);
                void run({ items: plan.todo.map((t) => tagsItem(t, plan.namesFor.get(t.task_id) ?? [], tags)), said: tagsText, why: plan.why });
              }}
            />
          ),
        };
      case "move": {
        const plan = planMove(picked, me);
        return {
          title: `Move ${plan.todo.length} to`,
          width: "w-[280px]",
          body: (
            <MovePanel
              plan={plan}
              projects={targets}
              title={titled}
              onPick={(to) => {
                close();
                // Each one lands on top, so the last goes first.
                const todo = plan.todo.filter((t) => (t.project_id ?? null) !== (to?.project_id ?? null)).reverse();
                void run({ items: todo.map((t) => moveItem(t, to)), said: (k) => movedText(k, to?.title ?? null), why: plan.why });
              }}
            />
          ),
        };
      }
      case "assign":
        return {
          title: target.projectId ? `Assign ${target.todo.length} to` : ACTION_LABELS.assign,
          width: "w-[250px]",
          body: (
            <AssignPanel
              target={target}
              me={me}
              title={titled}
              members={{ data: members.data, failure: members.isError && !members.data ? failureOf(members.error) : null, retry: () => void members.refetch(), retrying: members.isFetching }}
              onPick={(who) => {
                close();
                if (!target.projectId) return;
                const todo = target.todo.filter((t) => (t.assignee_id ?? null) !== (who?.id ?? null));
                void run({ items: todo.map((t) => assignItem(t, who)), said: (k) => assignedText(k, who && (who.id === me ? "you" : who.name)), why: target.why });
              }}
            />
          ),
        };
      case "order":
        return {
          title: `Order of ${tasksText(n)}`,
          width: "w-[280px]",
          body: (
            <ChoiceList
              label="Order"
              title={titled ? `Order of ${tasksText(n)}` : null}
              choices={orderChoices(picked).map((c) => ({
                ...c,
                onPick: () => {
                  close();
                  c.onPick();
                },
              }))}
            />
          ),
        };
      case "more":
        return {
          title: selectedText(n),
          width: "w-[240px]",
          body: (
            <ChoiceList
              label="More actions"
              title={null}
              choices={rest.map((a) => {
                const Icon = ICONS[a];
                return {
                  key: a,
                  danger: a === "delete",
                  hint: bulkKey(a),
                  label: (
                    <>
                      <Icon aria-hidden="true" strokeWidth={2} className="size-4 shrink-0" />
                      <span className={cn(off(a) && "text-secondary")}>{labelOf(a)}</span>
                    </>
                  ),
                  onPick: () => act(a, anchor.current),
                };
              })}
            />
          ),
        };
    }
  };
  const open = panel ? panelOf(panel) : null;

  // ----------------------------------------------------------------------- drawing

  // One tab stop; the arrows move between the buttons.
  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    const buttons = [...(root.current?.querySelectorAll<HTMLElement>("button") ?? [])].filter((b) => b.offsetParent);
    const i = buttons.indexOf(document.activeElement as HTMLElement);
    const to = { ArrowRight: i + 1, ArrowLeft: i - 1, Home: 0, End: buttons.length - 1 }[e.key];
    if (i < 0 || to === undefined) return;
    e.preventDefault();
    buttons[(to + buttons.length) % buttons.length].focus();
  };
  const [stop, setStop] = useState("exit");
  const item = (key: string) => ({ "data-action": key, tabIndex: stop === key ? 0 : -1, onFocus: () => setStop(key) });
  const button = "min-h-11 gap-1.5 px-2.5 before:hidden [&_svg]:size-4 md:min-h-9";

  const actionButton = (a: BulkAction) => {
    const Icon = ICONS[a];
    return (
      <Button
        key={a}
        {...item(a)}
        variant="ghost"
        size="sm"
        aria-disabled={off(a) || busy || undefined}
        aria-expanded={isPanel(a) ? panel === a : undefined}
        aria-haspopup={isPanel(a) ? "dialog" : undefined}
        title={!n ? BULK_COPY.selectFirst : a === "assign" && target.why ? target.why : undefined}
        data-key={n ? KEY_OF_BULK[a] : undefined}
        data-key-text={ACTION_LABELS[a]}
        onClick={(e) => act(a, e.currentTarget)}
        className={cn(button, a === "delete" && "text-error", panel === a && "bg-surface-sunken")}
      >
        {tier === "small" ? null : <Icon aria-hidden="true" strokeWidth={2} />}
        {labelOf(a)}
      </Button>
    );
  };
  const selectAll = (
    <Button {...item("all")} variant="text" size="sm" onClick={() => api.setMany(rows, !all)} className="before:hidden max-md:min-h-11">
      {all ? BULK_COPY.clearAll : selectAllText(rows.length)}
    </Button>
  );

  return (
    <>
      {/* eslint-disable-next-line jsx-a11y/interactive-supports-focus -- one of its buttons is the tab stop */}
      <div
        ref={root}
        role="toolbar"
        aria-label={toolbarLabel(n)}
        aria-busy={busy || undefined}
        onKeyDown={onKeyDown}
        className="rounded-card border-2 bg-surface-raised px-1.5 py-[3px] font-body text-sm leading-5 text-primary [border-color:var(--text-primary)]"
      >
        <div className="flex items-center gap-0.5">
          <Button {...item("exit")} variant="ghost" size="icon" aria-label={BULK_COPY.exit} title={`${BULK_COPY.exit} (Esc)`} onClick={api.stop} className="shrink-0 md:size-9">
            <X aria-hidden="true" strokeWidth={2} />
          </Button>
          <span className="shrink-0 whitespace-nowrap px-1 font-bold tabular-nums">{selectedText(n)}</span>
          {tier === "small" ? null : <span className="ml-2 shrink-0">{selectAll}</span>}
          <span className="min-w-1 flex-1" />
          {inBar.map(actionButton)}
          {rest.length ? (
            <Button
              {...item("more")}
              variant="ghost"
              size="sm"
              aria-disabled={!n || busy || undefined}
              aria-haspopup="dialog"
              aria-expanded={panel === "more"}
              title={n ? undefined : BULK_COPY.selectFirst}
              onClick={(e) => {
                if (busy || !n) return;
                anchor.current = e.currentTarget;
                setPanel((p) => (p === "more" ? null : "more"));
              }}
              className={cn(button, panel === "more" && "bg-surface-sunken")}
            >
              {tier === "small" ? null : <Ellipsis aria-hidden="true" strokeWidth={2} />}
              {BULK_COPY.more}
            </Button>
          ) : null}
        </div>
        {tier === "small" ? (
          <div className="flex items-center justify-between gap-2 border-t border-border pl-2 pr-1.5 text-[13px] text-secondary">
            <span>{BULK_COPY.tapRows}</span>
            {selectAll}
          </div>
        ) : null}
      </div>

      {phone ? (
        <Sheet
          open={!!open}
          onOpenChange={(o) => !o && close()}
          side="bottom"
          label={open?.title ?? ""}
          closeLabel="Close"
          header={<span className="min-w-0 truncate font-heading text-base leading-6 [font-weight:var(--w-heading)]">{open?.title}</span>}
          onCloseAutoFocus={(e) => {
            e.preventDefault();
            anchor.current?.focus();
          }}
        >
          <div className="max-h-[70dvh] overflow-y-auto pb-2">{open?.body}</div>
        </Sheet>
      ) : (
        <Popover open={!!open} onOpenChange={(o) => !o && close()}>
          <PopoverAnchor virtualRef={anchor as React.RefObject<HTMLElement>} />
          <PopoverContent
            key={panel}
            align="end"
            sideOffset={6}
            aria-label={open?.title}
            className={cn(PANEL, open?.width)}
            onInteractOutside={(e) => {
              if (anchor.current?.contains(e.target as Node)) e.preventDefault();
            }}
            onCloseAutoFocus={(e) => {
              e.preventDefault();
              // Not when another panel or the confirm took its place, or the bar has gone.
              if (document.activeElement === document.body) anchor.current?.focus();
            }}
          >
            {open?.body}
          </PopoverContent>
        </Popover>
      )}

      <ConfirmDialog
        open={asking}
        onOpenChange={setAsking}
        title={deleteTitle(deletes.todo.length, n)}
        body={
          <>
            {deletes.why ? <span className="block">{`${deletes.left.length} ${deletes.left.length === 1 ? "stays" : "stay"}. ${deletes.why}`}</span> : null}
            <span className="block">{deleteRepeatNote(deletes.todo, now) ?? (deletes.why ? null : "Their subtasks go with them.")}</span>
          </>
        }
        note={TRASH_NOTE}
        confirmLabel="Move to Trash"
        cancelLabel="Cancel"
        onConfirm={() => {
          setAsking(false);
          void run({ items: deletes.todo.map(deleteItem), said: deletedText, why: deletes.why && `${deletes.left.length} not deleted.`, keep: { ids: deletes.left.map((t) => t.task_id), note: "locked" }, unlink: true });
        }}
      />
    </>
  );
}
