"use client";
import { useRef, useState, type ReactNode } from "react";
import { DndContext, KeyboardSensor, PointerSensor, closestCenter, useSensor, useSensors } from "@dnd-kit/core";
import { SortableContext, sortableKeyboardCoordinates, useSortable, verticalListSortingStrategy } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { Check, ChevronDown, Ellipsis } from "lucide-react";
import { Pill, RadioPills } from "@/app/components/boards/BoardFiltersPanel";
import { Popover, PopoverContent, PopoverTrigger } from "@/app/components/shadcn/popover";
import { GripDots } from "@/app/components/sort/SortDnd";
import { TagChecklist } from "@/app/components/tags/TagChecklist";
import { Button } from "@/app/components/ui/button";
import { Sheet } from "@/app/components/ui/overlay";
import { TABLE_DUES, TABLE_GROUPS, TABLE_STATUSES, type TableColumn } from "@/app/contracts/enums";
import type { Tag, TableView } from "@/app/contracts/responses";
import { DUE_LABELS, PRIORITY_ORDER, shownText, toggleValue } from "@/lib/boards";
import {
  COLUMN_INFO,
  FROZEN,
  GROUP_LABELS,
  NO_PROJECT,
  STATUS_OPTIONS,
  TABLE_COPY,
  defaultView,
  filterCount,
  isAlwaysShown,
  withHidden,
  withMoved,
} from "@/lib/tableView";
import { filterButtonText } from "@/lib/tags";
import { cn } from "@/lib/utils";
import { ChoiceList, type TableProject } from "./TableEditors";

const LEGEND = "mb-1.5 text-xs font-bold uppercase leading-4 tracking-[.05em] text-secondary";
const PANEL = "max-h-[var(--radix-popover-content-available-height)] overflow-y-auto rounded-card border-border bg-surface-raised text-primary shadow-overlay";
const TOOL = "min-h-11 px-3.5 [font-size:13px] md:min-h-9";
const TOOL_ON = "bg-accent-subtle [border-color:var(--text-primary)] [border-width:2px] enabled:hover:bg-accent-subtle";

export interface ToolbarProps {
  view: TableView;
  onView: (v: TableView) => void;
  /** Null inside one project. */
  projects: readonly TableProject[] | null;
  hasNoProject: boolean;
  /** The Assignee column can show. */
  shared: boolean;
  tags: readonly Tag[];
  tagCounts: ReadonlyMap<string, number>;
  shown: number;
  total: number;
  selecting: boolean;
  onSelect: () => void;
}

export function FilterPanel({ view, onView, projects, hasNoProject, tags, tagCounts, shown, total }: ToolbarProps) {
  const [tagsOpen, setTagsOpen] = useState(false);
  const f = view.filters;
  const set = (next: Partial<TableView["filters"]>) => onView({ ...view, filters: { ...f, ...next } });
  const toggle = <T extends string>(list: readonly T[], v: T) => (list.includes(v) ? list.filter((x) => x !== v) : [...list, v]);
  const places = [...(projects ?? []), ...(hasNoProject ? [{ project_id: NO_PROJECT, title: TABLE_COPY.noProject }] : [])];
  return (
    <div className="flex flex-col gap-4 font-body">
      <fieldset>
        <legend className={LEGEND}>Status</legend>
        <RadioPills label="Status" options={TABLE_STATUSES} value={f.status} labels={STATUS_OPTIONS} onChange={(status) => set({ status })} />
      </fieldset>
      <fieldset>
        <legend className={LEGEND}>Priority</legend>
        <div className="flex flex-wrap gap-2">
          {PRIORITY_ORDER.map((p) => (
            <Pill key={p} on={f.priority.includes(p)} onClick={() => set({ priority: toggleValue(f.priority, p, PRIORITY_ORDER) })}>
              {p}
            </Pill>
          ))}
        </div>
      </fieldset>
      <fieldset>
        <legend className={LEGEND}>Due</legend>
        <div className="flex flex-wrap gap-2">
          {TABLE_DUES.map((d) => (
            <Pill key={d} on={f.due.includes(d)} onClick={() => set({ due: toggleValue(f.due, d, TABLE_DUES) })}>
              {DUE_LABELS[d]}
            </Pill>
          ))}
        </div>
      </fieldset>
      {places.length > 1 ? (
        <fieldset className="min-w-0">
          <legend className={LEGEND}>Project</legend>
          <div className="flex max-h-40 flex-wrap gap-2 overflow-y-auto p-0.5">
            {places.map((p) => (
              <Pill key={p.project_id} on={f.projects.includes(p.project_id)} onClick={() => set({ projects: toggle(f.projects, p.project_id) })}>
                <span className="max-w-[220px] truncate">{p.title}</span>
              </Pill>
            ))}
          </div>
        </fieldset>
      ) : null}
      {tags.length ? (
        <fieldset className="min-w-0">
          <legend className={LEGEND}>Tag</legend>
          <Button variant="secondary" aria-expanded={tagsOpen} className={cn(TOOL, "max-w-full", f.tags.length && TOOL_ON)} onClick={() => setTagsOpen((o) => !o)}>
            <span className="truncate">{f.tags.length ? filterButtonText(f, tags) : TABLE_COPY.anyTag}</span>
            <ChevronDown aria-hidden="true" strokeWidth={2} className={cn("!size-4 transition-transform duration-fast", tagsOpen && "rotate-180")} />
          </Button>
          {tagsOpen ? (
            <div className="mt-2 rounded-card border border-border p-1">
              <TagChecklist tags={tags} counts={tagCounts} picked={f} onChange={(p) => set({ tags: [...p.tags], match: p.match })} />
            </div>
          ) : null}
        </fieldset>
      ) : null}
      <div className="flex min-h-9 items-center justify-between gap-3">
        <Button variant="text" className="[font-size:13px] underline underline-offset-2" disabled={filterCount(f) === 0} onClick={() => onView({ ...view, filters: defaultView(view.list).filters })}>
          {TABLE_COPY.clearFilters}
        </Button>
        <span aria-live="polite" className="text-[13px] leading-5 text-secondary">
          {shownText(shown, total)}
        </span>
      </div>
    </div>
  );
}

export function GroupPanel({ view, onView, projects, onDone }: Pick<ToolbarProps, "view" | "onView" | "projects"> & { onDone: () => void }) {
  return (
    <ChoiceList
      label={TABLE_COPY.groupBy}
      choices={TABLE_GROUPS.filter((g) => g !== "project" || projects).map((g) => ({
        key: g,
        label:
          g === "due" ? (
            <span className="min-w-0">
              Due date <span className="block text-xs font-normal text-secondary">Overdue · Today · This week · Later · No date</span>
            </span>
          ) : (
            GROUP_LABELS[g]
          ),
        current: view.group === g,
        onPick: () => {
          onView({ ...view, group: g });
          onDone();
        },
      }))}
    />
  );
}

function ColumnRow({ id, hidden, onToggle }: { id: TableColumn; hidden: boolean; onToggle: () => void }) {
  const fixed = FROZEN.includes(id);
  const always = isAlwaysShown(id);
  const s = useSortable({ id, disabled: fixed });
  const label = COLUMN_INFO[id].label;
  return (
    <li
      ref={s.setNodeRef}
      style={{ transform: CSS.Translate.toString(s.transform), transition: s.transition }}
      className={cn("flex min-h-11 items-center gap-1 rounded-control bg-surface-raised md:min-h-10", s.isDragging && "relative z-10 shadow-raised")}
    >
      {fixed ? (
        <span aria-hidden="true" className="w-7 shrink-0" />
      ) : (
        <button
          type="button"
          ref={s.setActivatorNodeRef}
          {...s.attributes}
          {...s.listeners}
          aria-label={`Move ${label}`}
          className="grid h-10 w-7 shrink-0 cursor-grab touch-none place-items-center rounded-control text-secondary hover:text-primary focus-visible:[outline-style:solid] focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-focus-ring"
        >
          <GripDots />
        </button>
      )}
      <label className={cn("flex min-h-10 min-w-0 flex-1 items-center gap-2.5 rounded-control px-1 text-sm leading-5 has-[:focus-visible]:[outline-style:solid] has-[:focus-visible]:outline-2 has-[:focus-visible]:-outline-offset-2 has-[:focus-visible]:outline-focus-ring", always ? "text-secondary" : "cursor-pointer hover:bg-surface-sunken")}>
        <input type="checkbox" className="sr-only" checked={!hidden} disabled={always} onChange={onToggle} />
        <span aria-hidden="true" className={cn("grid size-5 shrink-0 place-items-center rounded-[5px] border-2", hidden ? "border-border-strong" : "border-accent-fill bg-accent-fill text-on-accent", always && "opacity-60")}>
          {hidden ? null : <Check strokeWidth={3} className="size-3.5" />}
        </span>
        {always ? `${label} · ${TABLE_COPY.alwaysShown}` : label}
      </label>
    </li>
  );
}

export function ColumnsPanel({ view, onView, projects, shared }: Pick<ToolbarProps, "view" | "onView" | "projects" | "shared">) {
  const cols = view.columns.filter((c) => (c.id !== "project" || projects) && (c.id !== "assignee" || shared));
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 4 } }), useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }));
  return (
    <div className="flex flex-col font-body">
      <p className={LEGEND}>
        {TABLE_COPY.columns} <span className="normal-case tracking-normal">· {TABLE_COPY.dragHint}</span>
      </p>
      <DndContext
        sensors={sensors}
        collisionDetection={closestCenter}
        onDragEnd={(e) => {
          if (e.over && e.over.id !== e.active.id) onView(withMoved(view, e.active.id as TableColumn, e.over.id as TableColumn));
        }}
      >
        <SortableContext items={cols.map((c) => c.id)} strategy={verticalListSortingStrategy}>
          <ul>
            {cols.map((c) => (
              <ColumnRow key={c.id} id={c.id} hidden={c.hidden} onToggle={() => onView(withHidden(view, c.id, !c.hidden))} />
            ))}
          </ul>
        </SortableContext>
      </DndContext>
      <p className="flex min-h-9 items-center gap-1.5 text-xs leading-4 text-secondary">
        {TABLE_COPY.savedHere}
        <Button variant="text" className="min-h-9 [font-size:12px] underline underline-offset-2" onClick={() => onView({ ...view, columns: defaultView(view.list).columns })}>
          {TABLE_COPY.reset}
        </Button>
      </p>
    </div>
  );
}

function ToolPopover({ label, on, name, width, children }: { label: string; on?: boolean; name: string; width: string; children: (close: () => void) => ReactNode }) {
  const [open, setOpen] = useState(false);
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button variant="secondary" className={cn(TOOL, on && TOOL_ON)}>
          {label}
        </Button>
      </PopoverTrigger>
      <PopoverContent align="end" aria-label={name} className={cn(PANEL, "p-3", width)}>
        {children(() => setOpen(false))}
      </PopoverContent>
    </Popover>
  );
}

const filterLabel = (view: TableView) => {
  const n = filterCount(view.filters);
  return n ? `${TABLE_COPY.filter} · ${n}` : TABLE_COPY.filter;
};

/** Filter, Group, Columns and Select, at the end of the bar. */
export function TableTools(p: ToolbarProps) {
  const { view } = p;
  return (
    <div className="flex flex-wrap items-center gap-2">
      <ToolPopover label={filterLabel(view)} on={filterCount(view.filters) > 0} name={TABLE_COPY.filter} width="w-[320px]">
        {() => <FilterPanel {...p} />}
      </ToolPopover>
      <ToolPopover label={`${TABLE_COPY.group}: ${GROUP_LABELS[view.group]}`} name={TABLE_COPY.groupBy} width="w-[260px]">
        {(close) => <GroupPanel {...p} onDone={close} />}
      </ToolPopover>
      <ToolPopover label={TABLE_COPY.columns} name={TABLE_COPY.columns} width="w-[290px]">
        {() => <ColumnsPanel {...p} />}
      </ToolPopover>
      <Button variant="secondary" aria-pressed={p.selecting} className={cn(TOOL, p.selecting && TOOL_ON)} onClick={p.onSelect}>
        {TABLE_COPY.select}
      </Button>
    </div>
  );
}

type Page = "menu" | "filter" | "group" | "columns";

/** On a phone the four tools sit behind one "⋯" button, in a sheet. */
export function TableToolsPhone(p: ToolbarProps) {
  const [page, setPage] = useState<Page | null>(null);
  const button = useRef<HTMLButtonElement>(null);
  const n = filterCount(p.view.filters);
  const close = () => setPage(null);
  const titles: Record<Page, string> = { menu: "Table options", filter: TABLE_COPY.filter, group: TABLE_COPY.groupBy, columns: TABLE_COPY.columns };
  return (
    <>
      <Button ref={button} variant="secondary" size="icon" aria-label={n ? `Table options, ${filterLabel(p.view)}` : "Table options"} className={cn("shrink-0", n > 0 && TOOL_ON)} onClick={() => setPage("menu")}>
        <Ellipsis aria-hidden="true" strokeWidth={2} />
      </Button>
      <Sheet
        open={page !== null}
        onOpenChange={(o) => !o && close()}
        side="bottom"
        label={titles[page ?? "menu"]}
        closeLabel="Close"
        header={<span className="font-heading text-lg leading-6 [font-weight:var(--w-heading)]">{titles[page ?? "menu"]}</span>}
        onCloseAutoFocus={(e) => {
          e.preventDefault();
          button.current?.focus();
        }}
      >
        <div className="max-h-[70dvh] overflow-y-auto px-1 pb-2">
          {page === "menu" ? (
            <ChoiceList
              label="Table options"
              title={null}
              choices={[
                { key: "filter", label: filterLabel(p.view), onPick: () => setPage("filter") },
                { key: "group", label: `${TABLE_COPY.group}: ${GROUP_LABELS[p.view.group]}`, onPick: () => setPage("group") },
                { key: "columns", label: TABLE_COPY.columns, onPick: () => setPage("columns") },
                {
                  key: "select",
                  label: TABLE_COPY.select,
                  onPick: () => {
                    close();
                    p.onSelect();
                  },
                },
              ]}
            />
          ) : page === "filter" ? (
            <FilterPanel {...p} />
          ) : page === "group" ? (
            <GroupPanel {...p} onDone={close} />
          ) : page === "columns" ? (
            <ColumnsPanel {...p} />
          ) : null}
        </div>
      </Sheet>
    </>
  );
}
