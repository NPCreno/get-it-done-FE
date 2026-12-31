"use client";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { Check, Minus, Plus } from "lucide-react";
import LoadError from "@/app/components/LoadError";
import { MonthGrid } from "@/app/components/fields/MonthGrid";
import { dayKey } from "@/app/components/fields/calendar";
import { ChoiceList, ProjectDot, type TableProject } from "@/app/components/table/TableEditors";
import { PriorityPill } from "@/app/components/table/PriorityPill";
import { TagDot } from "@/app/components/tags/TaskTags";
import { assigneeOptions, UNASSIGNED } from "@/app/components/tasks/assignee";
import { Button } from "@/app/components/ui/button";
import { Avatar } from "@/app/components/ui/display";
import { Input } from "@/app/components/ui/field";
import { TAG_NAME_MAX, type TaskPriority } from "@/app/contracts/enums";
import type { ChatMembers, Tag } from "@/app/contracts/responses";
import type { ITask } from "@/app/interface/ITask";
import { BULK_COPY, bulkDues, copiesNote, dueToDay, priorityNow, tagCountsOf, type BulkDue, type Plan, type TagChange } from "@/lib/bulk";
import { PRIORITY_ORDER } from "@/lib/boards";
import { TAG_COPY, matchTags, namedTags, newTagName, tagKey, tasksText } from "@/lib/tags";
import { cn } from "@/lib/utils";

const NOTE = "px-2.5 pb-1.5 pt-1 font-body text-[13px] leading-5 text-secondary";
export const PanelNote = ({ children }: { children: ReactNode }) => <p className={NOTE}>{children}</p>;

/** "Move 8 tasks to": quick days, a calendar behind a row, one day later, no date. */
export function DuePanel({ plan, now, title, onPick }: { plan: Plan; now: Date; title: boolean; onPick: (to: Pick<BulkDue, "due" | "said">) => void }) {
  const [calendar, setCalendar] = useState(false);
  const [view, setView] = useState({ year: now.getFullYear(), month: now.getMonth() });
  const [focusKey, setFocusKey] = useState(dayKey(now));
  const grid = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!calendar) return;
    const t = setTimeout(() => grid.current?.querySelector<HTMLElement>('[tabindex="0"]')?.focus(), 0);
    return () => clearTimeout(t);
  }, [calendar]);
  const copies = copiesNote(plan.todo);
  if (!plan.todo.length) return <PanelNote>{plan.why}</PanelNote>;
  const dues = bulkDues(plan.todo, now);
  const row = (d: BulkDue) => ({ key: d.key, label: d.label, hint: d.hint, onPick: () => onPick(d) });
  return (
    <div className="flex flex-col">
      {calendar ? (
        <div className="px-1 pb-1 pt-1.5">
          <MonthGrid gridRef={grid} now={now} selected={null} view={view} onView={setView} focusKey={focusKey} onFocusKey={setFocusKey} onPick={(day) => onPick(dueToDay(day, now))} />
        </div>
      ) : (
        <ChoiceList
          label={`Move ${tasksText(plan.todo.length)} to`}
          title={title ? undefined : null}
          choices={[
            ...dues.slice(0, 3).map(row),
            { key: "pick", label: "Pick a date…", onPick: () => setCalendar(true) },
            ...dues.slice(3).map(row),
          ]}
        />
      )}
      {copies ? <PanelNote>{copies}</PanelNote> : null}
      {plan.why ? <PanelNote>{plan.why}</PanelNote> : null}
    </div>
  );
}

export function PriorityPanel({ tasks, title, onPick }: { tasks: readonly ITask[]; title: boolean; onPick: (p: TaskPriority) => void }) {
  return (
    <div className="flex flex-col">
      <ChoiceList
        label={`Set priority for ${tasks.length}`}
        title={title ? undefined : null}
        choices={PRIORITY_ORDER.map((p, i) => ({ key: p, label: <PriorityPill priority={p} />, hint: String(i + 1), current: tasks.every((t) => t.priority === p), onPick: () => onPick(p) }))}
      />
      <PanelNote>{priorityNow(tasks)}</PanelNote>
    </div>
  );
}

/** Tags with three states: on every task, on some ("–", left as it is unless clicked), on none. Saved with Apply. */
export function TagsPanel({ tasks, tags, title, onApply, onCancel }: { tasks: readonly ITask[]; tags: readonly Tag[]; title: boolean; onApply: (c: TagChange) => void; onCancel: () => void }) {
  const [q, setQ] = useState("");
  const [made, setMade] = useState<string[]>([]);
  const [picks, setPicks] = useState<ReadonlyMap<string, boolean>>(new Map());
  const field = useRef<HTMLInputElement>(null);
  useEffect(() => {
    const t = setTimeout(() => field.current?.focus(), 0);
    return () => clearTimeout(t);
  }, []);
  const counts = tagCountsOf(tasks, tags);
  const all = [...namedTags(made, tags).filter((t) => t.isNew), ...tags];
  const shown = matchTags(q, all);
  const fresh = newTagName(q, all);
  const stateOf = (name: string): boolean | "some" => {
    const n = counts.get(tagKey(name)) ?? 0;
    return picks.get(tagKey(name)) ?? (n === tasks.length ? true : n > 0 ? "some" : false);
  };
  const flip = (name: string) => setPicks((p) => new Map(p).set(tagKey(name), stateOf(name) !== true));
  const create = (name: string) => {
    setMade((m) => [...m, name]);
    setPicks((p) => new Map(p).set(tagKey(name), true));
    setQ("");
    field.current?.focus();
  };
  const nameOf = (key: string) => all.find((t) => tagKey(t.name) === key)?.name ?? key;
  const add = [...picks].filter(([, on]) => on).map(([k]) => nameOf(k));
  const remove = [...picks].filter(([k, on]) => !on && counts.has(k)).map(([k]) => nameOf(k));
  return (
    <div className="flex flex-col gap-1 p-1 font-body">
      {title ? <p className="px-1.5 pb-1 pt-0.5 text-xs font-bold uppercase leading-4 tracking-[.05em] text-secondary">{`Tags on ${tasksText(tasks.length)}`}</p> : null}
      <Input
        ref={field}
        aria-label={TAG_COPY.searchOrCreate}
        placeholder={TAG_COPY.searchOrCreate}
        value={q}
        autoComplete="off"
        maxLength={TAG_NAME_MAX}
        onChange={(e) => setQ(e.target.value.replace(/^\s*[#+]/, ""))}
        onKeyDown={(e) => {
          if (e.key !== "Enter" || e.nativeEvent.isComposing) return;
          e.preventDefault();
          const exact = shown.find((t) => tagKey(t.name) === tagKey(q));
          if (!q.trim()) onApply({ add, remove });
          else if (exact) flip(exact.name);
          else if (fresh) create(fresh);
          if (q.trim()) setQ("");
        }}
      />
      {fresh ? (
        <button
          type="button"
          onClick={() => create(fresh)}
          className="flex min-h-11 w-full items-center gap-2 rounded-control bg-accent-subtle px-2 text-left text-[15px] leading-5 text-primary focus-visible:[outline-style:solid] focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-focus-ring"
        >
          <Plus aria-hidden="true" strokeWidth={2.5} className="size-4 shrink-0" />
          <b className="shrink-0">Create</b>
          <span className="min-w-0 truncate">{fresh}</span>
        </button>
      ) : null}
      <div role="group" aria-label={TAG_COPY.tags} className="max-h-[min(264px,40dvh)] overflow-y-auto">
        {shown.map((t) => {
          const state = stateOf(t.name);
          const n = counts.get(tagKey(t.name)) ?? 0;
          const count = state === true ? tasks.length : state === "some" ? n : 0;
          return (
            <button
              key={tagKey(t.name)}
              type="button"
              role="checkbox"
              aria-checked={state === "some" ? "mixed" : state}
              onClick={() => flip(t.name)}
              className="flex min-h-11 w-full items-center gap-2.5 rounded-control px-2 text-left text-[15px] leading-5 text-primary hover:bg-surface-sunken focus-visible:[outline-style:solid] focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-focus-ring md:min-h-10"
            >
              <span aria-hidden="true" className={cn("grid size-5 shrink-0 place-items-center rounded-[5px] border-2", state ? "border-accent-fill bg-accent-fill text-on-accent" : "border-border-strong")}>
                {state === "some" ? <Minus strokeWidth={3} className="size-3.5" /> : state ? <Check strokeWidth={3} className="size-3.5" /> : null}
              </span>
              <TagDot color={t.color} />
              <span className="min-w-0 flex-1 truncate" title={t.name}>
                {t.name}
              </span>
              <span className="shrink-0 text-[13px] text-secondary">{count ? `${count} of ${tasks.length}` : ""}</span>
            </button>
          );
        })}
        {!shown.length && !fresh ? <p className="px-2 py-2 text-[13px] leading-5 text-secondary">{q.trim() ? `No tag matches “${q.trim()}”` : "Type a name to make your first tag."}</p> : null}
      </div>
      <div className="mt-1 flex justify-end gap-2 border-t border-border pt-2">
        <Button variant="ghost" size="sm" onClick={onCancel}>
          Cancel
        </Button>
        <Button size="sm" disabled={!add.length && !remove.length} onClick={() => onApply({ add, remove })}>
          Apply
        </Button>
      </div>
    </div>
  );
}

const SEARCH_FROM = 8;

/** "Move 5 to": a search past eight projects, no project, then the projects. */
export function MovePanel({ plan, projects, title, onPick }: { plan: Plan; projects: readonly TableProject[]; title: boolean; onPick: (to: TableProject | null) => void }) {
  const [q, setQ] = useState("");
  if (!plan.todo.length) return <PanelNote>{plan.why}</PanelNote>;
  const s = q.trim().toLowerCase();
  const shown = projects.filter((p) => p.title.toLowerCase().includes(s));
  const all = (id: string | null) => plan.todo.every((t) => (t.project_id ?? null) === id);
  return (
    <div className="flex flex-col">
      {projects.length > SEARCH_FROM ? (
        <div className="p-1">
          <Input type="search" aria-label="Search projects" placeholder="Search projects" className="min-h-9 text-sm" value={q} onChange={(e) => setQ(e.target.value)} autoComplete="off" />
        </div>
      ) : null}
      <div className="max-h-[min(320px,45dvh)] overflow-y-auto">
        <ChoiceList
          label={`Move ${plan.todo.length} to`}
          title={title ? undefined : null}
          choices={[
            ...(s ? [] : [{ key: "none", label: BULK_COPY.noProject, current: all(null), onPick: () => onPick(null) }]),
            ...shown.map((p) => ({
              key: p.project_id,
              label: (
                <>
                  <ProjectDot color={p.color} />
                  <span className="min-w-0 truncate">{p.title}</span>
                </>
              ),
              current: all(p.project_id),
              onPick: () => onPick(p),
            })),
          ]}
        />
        {s && !shown.length ? <PanelNote>No project matches “{q.trim()}”</PanelNote> : null}
      </div>
      <PanelNote>{BULK_COPY.moveNote}</PanelNote>
      {plan.why ? <PanelNote>{plan.why}</PanelNote> : null}
    </div>
  );
}

/** You, the project's people, Nobody; or why nobody can be picked. */
export function AssignPanel({
  target,
  members,
  me,
  title,
  onPick,
}: {
  target: { todo?: readonly ITask[]; why: string | null; projectId: string | null };
  members: { data?: ChatMembers; failure: Parameters<typeof LoadError>[0]["failure"] | null; retry: () => void; retrying: boolean };
  me: string;
  title: boolean;
  onPick: (who: { id: string; name: string } | null) => void;
}) {
  const todo = target.todo;
  if (!target.projectId || !todo) return <PanelNote>{target.why}</PanelNote>;
  if (members.failure) return <LoadError widget="the project's members" failure={members.failure} onRetry={members.retry} retrying={members.retrying} variant="compact" />;
  if (!members.data) return <PanelNote>Loading…</PanelNote>;
  const names = new Map([members.data.owner, ...members.data.members].map((p) => [p.user_id, p.username]));
  const people = assigneeOptions(members.data, me).filter((o) => o.value !== UNASSIGNED);
  return (
    <div className="flex flex-col">
      <ChoiceList
        label={`Assign ${todo.length} to`}
        title={title ? undefined : null}
        choices={[
          ...people
            .sort((a, b) => Number(b.value === me) - Number(a.value === me))
            .map((p) => ({
              key: p.value,
              label: (
                <>
                  <Avatar name={names.get(p.value)} className="size-6 text-[10px]" />
                  <span className="min-w-0 truncate">{p.value === me ? "You" : p.label}</span>
                </>
              ),
              current: todo.every((t) => t.assignee_id === p.value),
              onPick: () => onPick({ id: p.value, name: names.get(p.value) ?? "" }),
            })),
          { key: "nobody", label: "Nobody", current: todo.every((t) => !t.assignee_id), onPick: () => onPick(null) },
        ]}
      />
      {target.why ? <PanelNote>{target.why}</PanelNote> : null}
    </div>
  );
}
