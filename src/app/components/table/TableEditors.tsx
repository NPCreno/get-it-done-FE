"use client";
import { useEffect, useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import { assigneeOptions, isTeamProject, UNASSIGNED } from "@/app/components/tasks/assignee";
import LoadError from "@/app/components/LoadError";
import { MonthGrid } from "@/app/components/fields/MonthGrid";
import { dayKey } from "@/app/components/fields/calendar";
import { Avatar } from "@/app/components/ui/display";
import { Input } from "@/app/components/ui/field";
import type { TaskPriority } from "@/app/contracts/enums";
import type { ITask } from "@/app/interface/ITask";
import { PRIORITY_ORDER } from "@/lib/boards";
import { useChatMembers } from "@/lib/query/chat";
import { failureOf } from "@/lib/query/unwrap";
import { projectDotColor } from "@/lib/projectColors";
import { TABLE_COPY, dayText, duePicks, dueOn, readDue, rowDue } from "@/lib/tableView";
import { cn } from "@/lib/utils";
import { PriorityPill } from "./PriorityPill";

export interface TableProject {
  project_id: string;
  title: string;
  color: string | null;
}

export function ProjectDot({ color }: { color: string | null | undefined }) {
  return <span aria-hidden="true" className="size-2.5 shrink-0 rounded-[3px]" style={{ backgroundColor: projectDotColor(color) }} />;
}

export interface Choice {
  key: string;
  label: ReactNode;
  /** At the end of the row: the key that picks it. */
  hint?: string;
  current?: boolean;
  danger?: boolean;
  onPick: () => void;
}

const HEAD = "px-2.5 pb-1 pt-1.5 text-xs font-bold uppercase leading-4 tracking-[.05em] text-secondary";

/** A list to pick from: the arrows move, Enter picks, and an item's own key picks it at once. */
export function ChoiceList({ label, title = label, choices, focusFirst = true }: { label: string; title?: string | null; choices: readonly Choice[]; focusFirst?: boolean }) {
  const root = useRef<HTMLDivElement>(null);
  // Not `autoFocus`: a sheet or popover would move the focus again.
  useEffect(() => {
    if (!focusFirst) return;
    const t = setTimeout(() => (root.current?.querySelector<HTMLElement>("[aria-current=true]") ?? root.current?.querySelector<HTMLElement>("button"))?.focus(), 0);
    return () => clearTimeout(t);
  }, [focusFirst]);
  const onKeyDown = (e: KeyboardEvent) => {
    const all = [...(root.current?.querySelectorAll<HTMLElement>("button") ?? [])];
    const i = all.indexOf(document.activeElement as HTMLElement);
    const to = { ArrowDown: i + 1, ArrowUp: i - 1, Home: 0, End: all.length - 1 }[e.key];
    if (to !== undefined) {
      e.preventDefault();
      all[(to + all.length) % all.length]?.focus();
      return;
    }
    const byKey = choices.find((c) => c.hint?.toLowerCase() === e.key.toLowerCase());
    if (byKey && !e.ctrlKey && !e.metaKey && !e.altKey) {
      e.preventDefault();
      byKey.onPick();
    }
  };
  return (
    // eslint-disable-next-line jsx-a11y/no-noninteractive-element-interactions -- the arrows move between its buttons, which are the focus stops
    <div ref={root} role="group" aria-label={label} onKeyDown={onKeyDown} className="flex flex-col font-body">
      {title ? <p className={HEAD}>{title}</p> : null}
      {choices.map((c) => (
        <button
          key={c.key}
          type="button"
          aria-current={c.current || undefined}
          onClick={c.onPick}
          className={cn(
            "flex min-h-11 w-full items-center gap-2 rounded-control px-2.5 text-left text-[15px] leading-5 md:min-h-10 md:text-sm",
            "hover:bg-surface-sunken focus-visible:[outline-style:solid] focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-focus-ring",
            c.danger ? "text-error" : "text-primary",
            c.current && "bg-accent-subtle font-semibold hover:bg-accent-subtle"
          )}
        >
          <span className="flex min-w-0 flex-1 items-center gap-2">{c.label}</span>
          {c.hint ? (
            <span aria-hidden="true" className="text-xs text-secondary">
              {c.hint}
            </span>
          ) : null}
        </button>
      ))}
    </div>
  );
}

export function PriorityEditor({ value, title, onPick }: { value: TaskPriority; title?: null; onPick: (p: TaskPriority) => void }) {
  return (
    <ChoiceList
      label="Priority"
      title={title}
      choices={PRIORITY_ORDER.map((p, i) => ({ key: p, label: <PriorityPill priority={p} />, hint: String(i + 1), current: p === value, onPick: () => onPick(p) }))}
    />
  );
}

/** Quick days, a calendar, and a box that reads "fri", "jan 12" and "+3d". On a phone the calendar waits behind a row. */
export function DueEditor({ task, now, initial = "", phone, onPick }: { task: ITask; now: Date; initial?: string; phone: boolean; onPick: (due: string | null) => void }) {
  const old = rowDue(task);
  const [text, setText] = useState(initial);
  const [calendar, setCalendar] = useState(!phone);
  const start = old && new Date(old) > now ? new Date(old) : now;
  const [view, setView] = useState({ year: start.getFullYear(), month: start.getMonth() });
  const [focusKey, setFocusKey] = useState(dayKey(start));
  const field = useRef<HTMLInputElement>(null);
  const grid = useRef<HTMLDivElement>(null);
  const list = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (phone) return;
    const t = setTimeout(() => {
      field.current?.focus();
      field.current?.setSelectionRange(99, 99);
    }, 0);
    return () => clearTimeout(t);
  }, [phone]);
  const read = readDue(text, now, old);
  const same = (due: string | null) => (due === null ? old === null : old !== null && dayKey(new Date(due)) === dayKey(new Date(old)));
  const said = !text.trim() ? "" : read === undefined ? "No date in that yet" : read === null ? "No date" : dayText(read, { now });
  return (
    <div className="flex flex-col gap-1">
      {phone ? null : (
        <div className="flex flex-col gap-1 px-1 pb-1">
          <Input
            ref={field}
            aria-label="Due date: type a date"
            placeholder="fri, jan 12, +3d"
            className="min-h-9 text-sm"
            value={text}
            autoComplete="off"
            onChange={(e) => setText(e.target.value)}
            onKeyDown={(e) => {
              if (e.nativeEvent.isComposing) return;
              if (e.key === "Enter") {
                e.preventDefault();
                if (read !== undefined) onPick(read);
              } else if (e.key === "ArrowDown") {
                e.preventDefault();
                list.current?.querySelector("button")?.focus();
              }
            }}
          />
          <span role="status" className={cn("px-1.5 text-xs leading-4 text-secondary", !said && "sr-only")}>
            {said}
          </span>
        </div>
      )}
      <div ref={list}>
        <ChoiceList
          label="Due date"
          title={null}
          focusFirst={phone}
          choices={[
            ...duePicks(now, old).map((p) => ({ key: p.key, label: p.label, current: same(p.due), onPick: () => onPick(p.due) })),
            ...(calendar ? [] : [{ key: "calendar", label: "Pick a date…", onPick: () => setCalendar(true) }]),
          ]}
        />
      </div>
      {calendar ? (
        <div className="mt-1 flex flex-col gap-2 border-t border-border px-1 pt-2">
          <MonthGrid
            gridRef={grid}
            now={now}
            selected={old ? new Date(old) : null}
            view={view}
            onView={setView}
            focusKey={focusKey}
            onFocusKey={setFocusKey}
            onPick={(day) => onPick(dueOn(day, old))}
          />
        </div>
      ) : null}
    </div>
  );
}

/** You, the project's people, Nobody. */
export function AssigneeEditor({
  task,
  me,
  title = "Assign to",
  onPick,
}: {
  task: ITask;
  me: string;
  title?: string | null;
  onPick: (who: { id: string; name: string } | null) => void;
}) {
  const members = useChatMembers(task.project_id ?? undefined);
  if (members.isError && !members.data)
    return <LoadError widget="the project's members" failure={failureOf(members.error)} onRetry={() => void members.refetch()} retrying={members.isFetching} variant="compact" />;
  if (!members.data)
    return (
      <p role="status" className="px-2.5 py-3 text-sm leading-5 text-secondary">
        Loading…
      </p>
    );
  if (!isTeamProject(members.data) && !task.assignee_id) return <p className="px-2.5 py-3 text-sm leading-5 text-secondary">{TABLE_COPY.lockedAssignee}</p>;
  const people = assigneeOptions(members.data, me).filter((o) => o.value !== UNASSIGNED);
  const names = new Map([members.data.owner, ...members.data.members].map((p) => [p.user_id, p.username]));
  return (
    <ChoiceList
      label="Assign to"
      title={title}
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
            current: p.value === task.assignee_id,
            onPick: () => onPick({ id: p.value, name: names.get(p.value) ?? "" }),
          })),
        { key: "nobody", label: "Nobody", current: !task.assignee_id, onPick: () => onPick(null) },
      ]}
    />
  );
}

export function ProjectEditor({ value, projects, title, onPick }: { value: string | null; projects: readonly TableProject[]; title?: null; onPick: (p: TableProject) => void }) {
  return (
    <ChoiceList
      label="Project"
      title={title}
      choices={projects.map((p) => ({
        key: p.project_id,
        label: (
          <>
            <ProjectDot color={p.color} />
            <span className="min-w-0 truncate">{p.title}</span>
          </>
        ),
        current: p.project_id === value,
        onPick: () => onPick(p),
      }))}
    />
  );
}
