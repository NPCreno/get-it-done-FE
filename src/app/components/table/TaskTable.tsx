"use client";
import { useCallback, useEffect, useId, useLayoutEffect, useMemo, useRef, useState, type ClipboardEvent, type KeyboardEvent, type MouseEvent, type PointerEvent, type ReactNode } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Popover, PopoverAnchor, PopoverContent } from "@/app/components/shadcn/popover";
import { BoxMark, SelectBar, SelectScope } from "@/app/components/bulk/SelectParts";
import { useBulkSelect } from "@/app/components/bulk/useBulkSelect";
import { idIn, useQuickCreate } from "@/app/components/quickAdd/useQuickCreate";
import { TagPicker } from "@/app/components/tags/TagsField";
import { canDeleteTask } from "@/app/components/tasks/assignee";
import { Button } from "@/app/components/ui/button";
import { Dialog, Sheet } from "@/app/components/ui/overlay";
import { TAGS_PER_TASK, type TableColumn, type TaskStatus } from "@/app/contracts/enums";
import type { ProjectTask, TableView } from "@/app/contracts/responses";
import type { ITask } from "@/app/interface/ITask";
import type { ToastController } from "@/hooks/toastController";
import { useMediaQuery } from "@/hooks/useMediaQuery";
import { isUserFacing, type ApiFailure } from "@/lib/apiClient";
import { PRIORITY_ORDER } from "@/lib/boards";
import { useMoveTask } from "@/lib/query/boards";
import { useSetTaskAssignee, useUpdateTask } from "@/lib/query/mutations";
import { setTaskStarOptions } from "@/lib/query/stars";
import { useSetTaskTags, useTags } from "@/lib/query/tags";
import { settled } from "@/lib/query/unwrap";
import { TITLE_MAX, TITLE_MIN, titleProblem, type Parsed } from "@/lib/quickAdd";
import { seriesOf } from "@/lib/stars";
import {
  GUTTER,
  HEAD_ROW,
  TABLE_COPY,
  addDefaults,
  addRowOf,
  addTasksText,
  canSort,
  clampWidth,
  defaultView,
  drawnColumns,
  drawnRange,
  filterCount,
  filterWordsOf,
  groupAt,
  groupRows,
  isAddRow,
  isOpenRow,
  linesOf,
  liveFilters,
  moveCell,
  nextSort,
  passesFilters,
  pastedTitles,
  scrollCount,
  sortRows,
  tabCell,
  withWidth,
  type CellPos,
  type Line,
  type TableCtx,
} from "@/lib/tableView";
import { countTags, sameTags, tagKey, tagsOfRow } from "@/lib/tags";
import { runTaskKey } from "@/app/components/shortcuts/rowKeys";
import { claim, keyText, pressed as shortcutOf } from "@/lib/shortcutStore";
import type { ShortcutId } from "@/lib/shortcuts";
import { cn } from "@/lib/utils";
import { openComments } from "@/lib/commentsPanel";
import { openLinkPicker } from "@/lib/linksPanel";
import { openFilesList } from "@/lib/filesPanel";
import { useSharingEnabled } from "@/lib/sharing";
import { AssigneeEditor, ChoiceList, DueEditor, PriorityEditor, ProjectEditor, type Choice, type TableProject } from "./TableEditors";
import { AddInput, TitleInput, type Leave } from "./TableInputs";
import { CELL, CELL_EDITING, TableRow } from "./TableRow";
import { TableTools, TableToolsPhone, type ToolbarProps } from "./TableToolbar";
import { useTableEdits } from "./useTableEdits";

export const TABLE_PHONE_QUERY = "(max-width: 767px)";
const LONG_PRESS_MS = 500;
const PASTE_MAX = 50;
/** Rows are drawn in steps of this many, so a scroll doesn't redraw the table for each one. */
const STEP = 6;
const PANEL = "max-h-[var(--radix-popover-content-available-height)] overflow-y-auto rounded-card border-border bg-surface-raised p-1.5 text-primary shadow-overlay";

/** The cells whose editor opens under them. */
const LISTS: readonly TableColumn[] = ["project", "priority", "due", "tags", "assignee"];
const EDITOR_TITLE: Partial<Record<TableColumn, string>> = { project: "Project", priority: "Priority", due: "Due date", tags: "Tags", assignee: "Assign to" };

/** The tasks with each held one still under the row it was under. */
function keepPlaces(tasks: readonly ITask[], held: ReadonlyMap<string, { after: string | null }>): readonly ITask[] {
  if (!held.size) return tasks;
  const list = [...tasks];
  for (const [id, { after }] of held) {
    const from = list.findIndex((t) => t.task_id === id);
    if (from < 0 || (after !== null && !list.some((t) => t.task_id === after))) continue;
    const [task] = list.splice(from, 1);
    list.splice(after === null ? 0 : list.findIndex((t) => t.task_id === after) + 1, 0, task);
  }
  return list;
}

interface Edit extends CellPos {
  initial?: string;
}

/** The numbers for the table's heading line. */
export interface TableCounts {
  shown: number;
  open: number;
}

export interface TaskTableProps {
  /** Every task of the view in its manual order. */
  tasks: readonly ITask[];
  view: TableView;
  onView: (v: TableView) => void;
  /** The project of a one-project table. */
  projectId: string | null;
  /** The projects of the view, in the page's order. */
  projects: readonly TableProject[];
  /** The projects a task can go to (none while archived). */
  targets: readonly TableProject[];
  /** Someone else is in one of the projects: the Assignee column can show. */
  shared: boolean;
  archived: boolean;
  me: string;
  now: Date;
  toast: ToastController;
  onOpen: (task: ITask) => void;
  onDelete: (task: ITask) => void;
  /** The heading over the toolbar. */
  heading: (c: TableCounts) => ReactNode;
  /** The start of the toolbar: the view tabs and the scope switch. */
  lead: ReactNode;
}

/** FEAT-34: these keys act on a cell of the row, as a click there would. */
const TABLE_KEYS: Partial<Record<ShortcutId, TableColumn>> = { done: "done", star: "star", rename: "title", due: "due" };

/**
 * FEAT-27 the table: one row per task, each cell edited in place. One cell is the tab stop; the arrows move it. Only the
 * rows in sight are drawn (and the one with the ring), so a long list stays quick.
 */
export function TaskTable(p: TaskTableProps) {
  const { view, onView, projectId, archived, me, now, toast } = p;
  const all = projectId === null;
  const uid = useId();
  const qc = useQueryClient();
  const phone = useMediaQuery(TABLE_PHONE_QUERY);
  const coarse = useMediaQuery("(pointer: coarse)");
  const rowH = phone || coarse ? 48 : 36;
  const headH = phone || coarse ? 40 : 34;

  const { tags } = useTags();
  const edits = useTableEdits(toast);
  const update = useUpdateTask();
  const setTags = useSetTaskTags();
  const setAssignee = useSetTaskAssignee();
  const move = useMoveTask();
  const create = useQuickCreate();

  const scroller = useRef<HTMLDivElement>(null);
  const counter = useRef<HTMLSpanElement>(null);
  const anchor = useRef<HTMLElement | null>(null);

  const [active, setActive] = useState<CellPos | null>(null);
  const [focusTick, setFocusTick] = useState(0);
  const [edit, setEdit] = useState<Edit | null>(null);
  const [note, setNote] = useState<string | null>(null);
  const [live, setLive] = useState("");
  const [addIn, setAddIn] = useState<string | null>(null);
  const [menu, setMenu] = useState<{ task: ITask; x: number; y: number } | null>(null);
  const [moving, setMoving] = useState<ITask | null>(null);
  const [pasted, setPasted] = useState<{ titles: string[]; group: string | null } | null>(null);
  const [busy, setBusy] = useState(false);

  // ------------------------------------------------------------------ the rows

  // A row being changed keeps its place until the ring leaves it, and a ticked one for 5 s, so nothing jumps away.
  const [held, setHeld] = useState<ReadonlyMap<string, { place: ITask; after: string | null; timed: boolean }>>(new Map());
  const timers = useRef(new Map<string, ReturnType<typeof setTimeout>>());
  const tasksNow = useRef(p.tasks);
  useEffect(() => {
    tasksNow.current = p.tasks;
  }, [p.tasks]);
  useEffect(() => {
    const map = timers.current;
    return () => map.forEach(clearTimeout);
  }, []);
  const release = useCallback((which: (id: string, timed: boolean) => boolean) => {
    setHeld((h) => {
      const next = new Map([...h].filter(([id, v]) => !which(id, v.timed)));
      return next.size === h.size ? h : next;
    });
  }, []);
  const hold = useCallback(
    (task: ITask, ms?: number) => {
      const id = task.task_id;
      setHeld((h) => {
        const was = h.get(id);
        // The list can change its order too (a finished task goes last), so the row above is kept as well.
        const i = tasksNow.current.findIndex((t) => t.task_id === id);
        const after = was ? was.after : (tasksNow.current[i - 1]?.task_id ?? null);
        return new Map(h).set(id, { place: was?.place ?? task, after, timed: !!ms || !!was?.timed });
      });
      if (!ms) return;
      clearTimeout(timers.current.get(id));
      timers.current.set(
        id,
        setTimeout(() => {
          timers.current.delete(id);
          release((x) => x === id);
        }, ms)
      );
    },
    [release]
  );
  const activeRow = active?.row ?? null;
  useEffect(() => release((id, timed) => !timed && id !== activeRow), [activeRow, release]);
  if (addIn !== null && activeRow !== addRowOf(addIn)) setAddIn(null);

  const { projects } = p;
  const ctx: TableCtx = useMemo(() => ({ now, tags, projects: new Map(projects.map((x) => [x.project_id, x.title])) }), [now, tags, projects]);
  const colors = useMemo(() => new Map(projects.map((x) => [x.project_id, x.color])), [projects]);
  const filters = useMemo(() => liveFilters(view.filters, ctx, all), [view.filters, ctx, all]);
  const group = !all && view.group === "project" ? "none" : view.group;
  const rows = useMemo(
    () =>
      keepPlaces(p.tasks, held).map((raw) => {
        const task = edits.apply(raw);
        return { task, place: held.get(raw.task_id)?.place ?? task };
      }),
    [p.tasks, edits, held]
  );
  const shownRows = useMemo(() => rows.filter((r) => passesFilters(r.place, filters, ctx)), [rows, filters, ctx]);
  const groups = useMemo(() => groupRows(sortRows(shownRows, view.sort, ctx, me), group, ctx), [shownRows, view.sort, group, ctx, me]);
  const canAdd = !archived;
  const lines = useMemo(() => linesOf(groups, { canAdd, addIn }), [groups, canAdd, addIn]);
  const lineAt = useMemo(() => new Map(lines.map((l, i) => [l.key, i])), [lines]);
  const byId = useMemo(() => new Map(rows.map((r) => [r.task.task_id, r.task])), [rows]);

  // FEAT-28: several rows at once. The bar takes the toolbar's place; the ring stays in the grid.
  const lineTasks = useMemo(() => lines.flatMap((l) => (l.kind === "task" ? [l.row.task] : [])), [lines]);
  const taskKeys = useMemo(() => lineTasks.map((t) => t.task_id), [lineTasks]);
  const ringNow = useRef({ start: () => {}, stop: () => {} });
  const grid = useMemo(() => ({ order: taskKeys, onStart: () => ringNow.current.start(), onStop: () => ringNow.current.stop() }), [taskKeys]);
  const bulk = useBulkSelect({ rows: lineTasks, archived, toast, table: grid });
  const selecting = bulk.on;

  // --------------------------------------------------------------- the columns

  const [room, setRoom] = useState(0);
  useLayoutEffect(() => {
    const el = scroller.current;
    if (!el) return;
    const read = () => setRoom(el.clientWidth);
    read();
    const ro = new ResizeObserver(read);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  const [drag, setDrag] = useState<{ id: TableColumn; width: number } | null>(null);
  const gutter = phone ? (selecting ? 36 : 0) : GUTTER;
  const cols = useMemo(() => drawnColumns(drag ? withWidth(view, drag.id, drag.width) : view, { all, shared: p.shared, phone, room }), [view, drag, all, p.shared, phone, room]);
  const colIds = useMemo(() => cols.map((c) => c.id), [cols]);
  const lefts = useMemo(() => {
    const out = new Map<TableColumn, number>();
    let x = gutter;
    for (const c of cols) {
      if (!c.frozen) break;
      out.set(c.id, x);
      x += c.width;
    }
    return out;
  }, [cols, gutter]);
  const width = Math.max(
    cols.reduce((n, c) => n + c.width, gutter),
    room
  );
  const frozenWidth = cols.reduce((n, c) => (c.frozen ? n + c.width : n), gutter);
  const rowKeys = useMemo(() => [HEAD_ROW, ...lines.filter((l) => l.kind !== "group").map((l) => l.key)], [lines]);
  const firstCell: CellPos = { row: rowKeys[1] ?? HEAD_ROW, col: "title" };
  const ring = active && rowKeys.includes(active.row) ? { row: active.row, col: isAddRow(active.row) ? "title" : colIds.includes(active.col) ? active.col : colIds[0] } : firstCell;

  // ------------------------------------------------------------------ scrolling

  const [range, setRange] = useState({ from: 0, to: 40 });
  const [topGroup, setTopGroup] = useState<string | null>(null);
  const [edge, setEdge] = useState(false);
  const hideCounter = useRef<ReturnType<typeof setTimeout>>(undefined);
  const readScroll = useCallback(
    (moved: boolean) => {
      const el = scroller.current;
      if (!el) return;
      const seen = Math.max(0, el.clientHeight - headH);
      const r = drawnRange(el.scrollTop, seen, rowH, lines.length);
      const next = { from: Math.floor(r.from / STEP) * STEP, to: Math.ceil(r.to / STEP) * STEP };
      setRange((was) => (was.from === next.from && was.to === next.to ? was : next));
      const top = Math.floor(el.scrollTop / rowH);
      const g = groupAt(lines, top);
      setTopGroup(g && el.scrollTop > (lineAt.get(g.key) ?? 0) * rowH ? g.key : null);
      setEdge(el.scrollLeft > 0);
      if (!moved || !counter.current) return;
      const { at, of } = scrollCount(lines, Math.ceil((el.scrollTop + seen) / rowH) - 1);
      counter.current.textContent = `${at} of ${of}`;
      counter.current.style.opacity = el.scrollHeight > el.clientHeight + rowH ? "1" : "0";
      clearTimeout(hideCounter.current);
      hideCounter.current = setTimeout(() => counter.current && (counter.current.style.opacity = "0"), 900);
    },
    [lines, lineAt, rowH, headH]
  );
  useLayoutEffect(() => readScroll(false), [readScroll]);
  useEffect(() => () => clearTimeout(hideCounter.current), []);

  // ---------------------------------------------------------------------- focus

  const cellEl = useCallback(
    (pos: CellPos) => scroller.current?.querySelector<HTMLElement>(`[data-line="${CSS.escape(pos.row)}"] [data-col="${pos.col}"][data-cell]`) ?? null,
    []
  );
  const focusCell = useCallback((pos: CellPos) => {
    setNote(null);
    setActive(pos);
    setFocusTick((n) => n + 1);
  }, []);
  const lastTick = useRef(0);
  // eslint-disable-next-line react-hooks/exhaustive-deps -- runs after every draw, and does something once per `focusCell`
  useLayoutEffect(() => {
    if (focusTick === lastTick.current) return;
    lastTick.current = focusTick;
    const el = cellEl(ring);
    if (!el) return;
    el.focus({ preventScroll: true });
    el.scrollIntoView({ block: "nearest", inline: "nearest" });
    const text = ring.col === "title" ? el.querySelector<HTMLElement>("[data-fit]") : null;
    if (text && text.scrollWidth > text.clientWidth) {
      anchor.current = el;
      setNote(text.textContent);
    }
  });
  useLayoutEffect(() => {
    ringNow.current = {
      start: () => focusCell(byId.has(ring.row) ? ring : { row: taskKeys[0], col: "title" }),
      stop: () => {
        const at = document.activeElement;
        if (!at || at === document.body || scroller.current?.contains(at) || at.closest("[data-bulk-bar]")) focusCell(ring);
      },
    };
  });
  // The row with the ring went away (done, filtered out, moved, deleted): the one that took its place gets it.
  const lastIndex = useRef(1);
  const inside = useRef(false);
  useLayoutEffect(() => {
    if (!active) return;
    const i = rowKeys.indexOf(active.row);
    if (i >= 0) {
      lastIndex.current = i;
      return;
    }
    const row = rowKeys[Math.min(lastIndex.current, rowKeys.length - 1)];
    if (inside.current && (document.activeElement === document.body || scroller.current?.contains(document.activeElement))) focusCell({ row, col: active.col });
    else setActive({ row, col: active.col });
  }, [active, rowKeys, focusCell]);

  /** What a closing dialog hands the focus to: the button it came from may be gone. */
  const toRing = (e: Event) => {
    e.preventDefault();
    focusCell(ring);
  };
  const closeEdit = (toCell: boolean) => {
    const was = edit;
    setEdit(null);
    if (toCell && was) focusCell({ row: was.row, col: was.col });
  };

  // ------------------------------------------------------------------- locks

  const lockOf = useCallback(
    (t: ITask, col: TableColumn): string | null => {
      const repeats = !!t.repeat || !!t.template_id;
      switch (col) {
        case "done":
          return t.repeat && !t.repeat.due_today && t.status !== "Complete" ? TABLE_COPY.lockedNotDue : null;
        case "project":
          if (archived) return TABLE_COPY.lockedArchived;
          if (repeats) return TABLE_COPY.lockedRepeatMove;
          return t.user_id && t.user_id !== me ? TABLE_COPY.lockedProject : null;
        case "due":
          return repeats ? TABLE_COPY.lockedRepeatDue : null;
        case "assignee":
          return repeats ? TABLE_COPY.lockedRepeatAssignee : t.project_id ? null : TABLE_COPY.lockedAssignee;
        default:
          return null;
      }
    },
    [archived, me]
  );
  const say = (text: string) => setLive((was) => (was === text ? `${text}\u00a0` : text));
  const explain = (pos: CellPos, text: string) => {
    anchor.current = cellEl(pos);
    setNote(text);
    say(text);
  };

  // -------------------------------------------------------------------- saving

  const save = (task: ITask, col: TableColumn, patch: Partial<ITask>, send: () => Promise<unknown>) => {
    hold(task);
    edits.commit({ task, col, patch, send });
  };
  const savePriority = (t: ITask, priority: ITask["priority"]) => {
    if (priority !== t.priority) save(t, "priority", { priority }, () => update.mutateAsync({ taskId: t.task_id, body: { priority } }));
  };
  const saveDue = (t: ITask, due_date: string | null) => {
    if (due_date === (t.due_date ?? null)) return;
    // Its status may only be late because of the old date.
    const status: TaskStatus = t.status === "Overdue" ? "Pending" : t.status;
    save(t, "due", { due_date, status }, () => update.mutateAsync({ taskId: t.task_id, body: { due_date } }));
  };
  const saveTags = (t: ITask, names: readonly string[]) => {
    const was = tagsOfRow(t, tags).map((x) => x.name);
    if (sameTags(was, names)) return;
    const ids = tags.filter((x) => names.some((n) => tagKey(n) === tagKey(x.name))).map((x) => x.id);
    save(t, "tags", { tags: ids }, () => setTags.mutateAsync({ taskId: t.task_id, tags: [...names] }));
  };
  const runMove = (t: ITask, to: TableProject) => move.mutateAsync({ task: t as ProjectTask, toProjectId: to.project_id, slot: {} });
  const saveProject = (t: ITask, to: TableProject) => {
    if (to.project_id === t.project_id) return;
    save(t, "project", { project_id: to.project_id, project_title: to.title, assignee_id: null, assignee_username: null }, () => runMove(t, to));
  };
  const failed = (f: ApiFailure) => {
    if (isUserFacing(f)) toast.failure(f);
  };

  // --------------------------------------------------------------------- adding

  const addOne = async (parsed: Parsed, addGroup: string | null): Promise<boolean> => {
    const problem = titleProblem(parsed.title);
    if (problem) {
      toast.error(problem);
      return false;
    }
    const base = addDefaults({ ...view, group, filters }, addGroup, { projectId, now });
    const due_date = parsed.due ? new Date(parsed.due.day.getFullYear(), parsed.due.day.getMonth(), parsed.due.day.getDate(), parsed.due.time?.hours ?? 23, parsed.due.time?.minutes ?? 59).toISOString() : base.due_date;
    const priority = parsed.priority ?? base.priority ?? "Medium";
    // In a table of one tag a new task gets it too, or it would vanish at once.
    const wanted = filters.tags.length === 1 || filters.match === "all" ? tags.filter((t) => filters.tags.includes(t.id)).map((t) => t.name) : [];
    const names = [...parsed.tags.map((t) => t.name), ...wanted].filter((n, i, list) => list.findIndex((x) => tagKey(x) === tagKey(n)) === i).slice(0, TAGS_PER_TASK);
    const project_id = parsed.project?.project_id ?? base.project_id;
    const r = await create({
      ...base,
      ...(project_id ? { project_id } : {}),
      title: parsed.title,
      priority,
      status: "Pending",
      isRecurring: false,
      ...(due_date ? { due_date } : {}),
      ...(names.length ? { tags: names } : {}),
    });
    if (!r.ok) {
      failed(r);
      return false;
    }
    say(`Added ${parsed.title}`);
    const made = {
      task_id: idIn(r.data, "task_id") ?? "",
      status: "Pending",
      priority,
      due_date: due_date ?? null,
      project_id: project_id ?? null,
      tags: tags.filter((t) => names.some((n) => tagKey(n) === tagKey(t.name))).map((t) => t.id),
    } as unknown as ITask;
    if (!passesFilters(made, filters, ctx)) toast.success(TABLE_COPY.addedHidden);
    return true;
  };
  const groupOfRow = (row: string): string | null => {
    const l = lines[lineAt.get(row) ?? -1];
    return !l || l.kind === "group" || group === "none" ? null : l.group;
  };
  /** Many lines at once are asked about first; one line is only text. */
  const askPaste = (row: string) => (text: string) => {
    const titles = pastedTitles(text).filter((t) => t.length >= TITLE_MIN);
    if (titles.length < 2 || !canAdd) return false;
    setPasted({ titles: titles.slice(0, PASTE_MAX).map((t) => t.slice(0, TITLE_MAX)), group: groupOfRow(row) });
    return true;
  };
  const addPasted = async () => {
    if (!pasted) return;
    setBusy(true);
    let added = 0;
    for (const title of pasted.titles) {
      const base = addDefaults({ ...view, group, filters }, pasted.group, { projectId, now });
      const r = await create({ ...base, title, priority: base.priority ?? "Medium", status: "Pending", isRecurring: false });
      if (!r.ok) {
        failed(r);
        break;
      }
      added += 1;
    }
    setBusy(false);
    setPasted(null);
    if (added) toast.success(added === 1 ? "Added 1 task" : `Added ${added} tasks`);
  };

  // ------------------------------------------------------------- opening a cell

  const sharing = useSharingEnabled();
  const showComments = (task: ITask) => {
    if (sharing) openComments({ taskId: task.task_id, title: task.title, openTask: () => p.onOpen(task) });
  };

  const showFiles = (task: ITask) => {
    if (sharing && task.files?.count)
      openFilesList({ taskId: task.task_id, title: task.title, project_id: task.project_id, template_id: task.template_id ?? null, openTask: () => p.onOpen(task) });
  };

  const open = (pos: CellPos, initial?: string) => {
    if (isAddRow(pos.row)) {
      setActive(pos);
      setEdit({ row: pos.row, col: "title", initial });
      return;
    }
    const task = byId.get(pos.row);
    if (!task) return;
    const lock = lockOf(task, pos.col);
    if (lock) return explain(pos, lock);
    setNote(null);
    edits.dismiss(task.task_id, pos.col);
    if (pos.col === "title" || LISTS.includes(pos.col)) {
      anchor.current = cellEl(pos);
      setActive(pos);
      setEdit({ ...pos, initial });
    } else if (pos.col === "subtasks" || pos.col === "repeat" || pos.col === "description") p.onOpen(task);
    else if (pos.col === "comments") showComments(task);
    else if (pos.col === "files") showFiles(task);
    else if (pos.col === "after") {
      if (sharing) openLinkPicker([task], "after");
    }
    else cellEl(pos)?.querySelector("button")?.click();
  };

  /** Down after a title: the next row, or the place to add another one at the end of the group. */
  const below = (row: string): CellPos => {
    const i = lineAt.get(row) ?? -1;
    const next = lines[i + 1];
    if (next?.kind === "group" && canAdd) {
      const g = groupOfRow(row);
      if (g !== null) {
        setAddIn(g);
        return { row: addRowOf(g), col: "title" };
      }
    }
    return { row: rowKeys[Math.min(rowKeys.length - 1, rowKeys.indexOf(row) + 1)], col: "title" };
  };
  const leaveTitle = (row: string, leave: Leave) => {
    setEdit(null);
    if (leave === "none") return;
    const here: CellPos = { row, col: "title" };
    focusCell(leave === "down" ? below(row) : leave === "stay" ? here : (tabCell(here, leave === "left", { rows: rowKeys, cols: colIds }) ?? here));
  };

  const pickRow = (id: string, range = false) => {
    setActive({ row: id, col: ring.col });
    if (selecting) bulk.toggle(id, range);
    else bulk.start(id);
  };

  // ------------------------------------------------------------------ the keys

  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    const target = e.target as HTMLElement;
    if (edit || e.defaultPrevented || !scroller.current?.contains(target) || target.closest("input:not([type=checkbox])")) return;
    const task = byId.get(ring.row);
    if ((e.ctrlKey || e.metaKey) && e.key === "Enter") {
      if (!task) return;
      e.preventDefault();
      p.onOpen(task);
      return;
    }
    if (selecting && task && e.shiftKey && !e.ctrlKey && !e.metaKey && !e.altKey && (e.key === "ArrowDown" || e.key === "ArrowUp")) {
      e.preventDefault();
      const next = taskKeys[taskKeys.indexOf(task.task_id) + (e.key === "ArrowDown" ? 1 : -1)];
      if (!bulk.has(task.task_id)) bulk.toggle(task.task_id);
      if (!next) return;
      bulk.extendTo(next, task.task_id);
      focusCell({ row: next, col: ring.col });
      return;
    }
    const seen = Math.floor(((scroller.current?.clientHeight ?? 0) - headH) / rowH) - 1;
    const to = moveCell(ring, e, { rows: rowKeys, cols: colIds, page: Math.max(1, seen) });
    if (to) {
      e.preventDefault();
      focusCell(to);
      return;
    }
    if (e.key === "Escape") {
      if (note) setNote(null);
      else if (task && edits.editOf(task.task_id, ring.col)?.state === "failed") edits.dismiss(task.task_id, ring.col);
      return;
    }
    // My keys; on a title or a date a letter is the start of an edit, and on a priority 1, 2 and 3 set it.
    const typed = isAddRow(ring.row) || ring.col === "title" || ring.col === "due";
    const id = selecting || !task ? null : shortcutOf(e.nativeEvent);
    if (id && task && !(typed && e.key.length === 1 && !e.altKey && !e.ctrlKey && !e.metaKey)) {
      const col = TABLE_KEYS[id];
      if (col) {
        claim(e, id);
        open({ row: task.task_id, col });
        return;
      }
      if (id === "pick" || runTaskKey(id, task, sharing)) {
        claim(e, id);
        if (id === "pick") pickRow(task.task_id);
        return;
      }
    }
    if (e.altKey || e.ctrlKey || e.metaKey || ring.row === HEAD_ROW) return;
    if (selecting) {
      // Nothing is edited meanwhile.
      if (e.key !== " " && e.key !== "Enter" && e.key.toLowerCase() !== "x") return;
      e.preventDefault();
      if (task) bulk.toggle(task.task_id, e.shiftKey);
      return;
    }
    if (e.key === " ") {
      e.preventDefault();
      if (ring.col === "done" || ring.col === "star" || isAddRow(ring.row)) open(ring);
      return;
    }
    if (e.key === "Enter") {
      e.preventDefault();
      open(ring);
      return;
    }
    if (e.key.length !== 1) return;
    if (typed) {
      e.preventDefault();
      open(ring, e.key);
    } else if (ring.col === "priority" && task) {
      const priority = PRIORITY_ORDER[Number(e.key) - 1];
      if (priority) savePriority(task, priority);
    }
  };

  const onPaste = (e: ClipboardEvent<HTMLDivElement>) => {
    if (edit || selecting || (!isAddRow(ring.row) && ring.col !== "title") || ring.row === HEAD_ROW || !scroller.current?.contains(e.target as Node)) return;
    const text = e.clipboardData.getData("text");
    if (!text.trim()) return;
    e.preventDefault();
    if (!askPaste(ring.row)(text)) open(ring, pastedTitles(text)[0]?.slice(0, TITLE_MAX * 3));
  };

  // ----------------------------------------------------------------- the pointer

  const posOf = (el: EventTarget | null): CellPos | null => {
    const cell = (el as HTMLElement | null)?.closest<HTMLElement>("[data-cell]");
    const row = cell?.closest<HTMLElement>("[data-line]")?.dataset.line;
    return cell && row ? { row, col: cell.dataset.col as TableColumn } : null;
  };
  const pressed = useRef<{ t: ReturnType<typeof setTimeout>; x: number; y: number } | null>(null);
  const swallow = useRef(false);
  const wasActive = useRef<CellPos | null>(null);
  const endPress = () => {
    if (pressed.current) clearTimeout(pressed.current.t);
    pressed.current = null;
  };
  useEffect(() => endPress, []);
  const openMenu = (row: string, x: number, y: number) => {
    const task = byId.get(row);
    if (!task) return;
    setNote(null);
    setActive({ row, col: ring.row === row ? ring.col : "title" });
    setMenu({ task, x, y });
  };
  const onPointerDown = (e: PointerEvent<HTMLDivElement>) => {
    swallow.current = false;
    wasActive.current = active;
    const line = (e.target as HTMLElement).closest<HTMLElement>("[data-line]")?.dataset.line;
    if (e.pointerType !== "touch" || !line || !byId.has(line) || (e.target as HTMLElement).closest("input:not([type=checkbox])")) return;
    const { clientX: x, clientY: y } = e;
    endPress();
    pressed.current = {
      x,
      y,
      t: setTimeout(() => {
        pressed.current = null;
        swallow.current = true;
        openMenu(line, x, y);
      }, LONG_PRESS_MS),
    };
  };
  const onClick = (e: MouseEvent<HTMLDivElement>) => {
    const target = e.target as HTMLElement;
    const pos = posOf(target);
    if (!pos || pos.row === HEAD_ROW) return;
    if (selecting && byId.has(pos.row)) {
      if (!target.closest("button")) pickRow(pos.row, e.shiftKey);
      return;
    }
    // The check, the star and "Try again" act by themselves; the ring comes along.
    if (target.closest("button")) return focusCell(pos);
    if (edit) {
      if (edit.row === pos.row && edit.col === pos.col) return;
      setEdit(null);
    }
    const again = wasActive.current?.row === pos.row && wasActive.current.col === pos.col;
    // A list opens at the first click; text at the second, so one click can choose a cell to type over.
    if (phone || coarse || isAddRow(pos.row) || LISTS.includes(pos.col) || again) open(pos);
    if (!isAddRow(pos.row) && pos.col !== "title" && !LISTS.includes(pos.col)) focusCell(pos);
    else if (!(phone || coarse || again) && pos.col === "title" && !isAddRow(pos.row)) focusCell(pos);
  };

  const moveOne = async (task: ITask, to: TableProject) => {
    setBusy(true);
    const r = await settled(runMove(task, to));
    setBusy(false);
    setMoving(null);
    if (r.ok) toast.success(`Moved 1 task to ${to.title}.`);
    else failed(r.failure);
  };

  // ------------------------------------------------------------------ resizing

  const startResize = (id: TableColumn, from: number) => (e: PointerEvent<HTMLSpanElement>) => {
    if (e.button !== 0) return;
    e.preventDefault();
    e.stopPropagation();
    const el = e.currentTarget;
    const x0 = e.clientX;
    let w = from;
    el.setPointerCapture(e.pointerId);
    const onMove = (m: globalThis.PointerEvent) => {
      w = clampWidth(from + m.clientX - x0);
      setDrag({ id, width: w });
    };
    const end = () => {
      el.removeEventListener("pointermove", onMove);
      setDrag(null);
      if (w !== from) onView(withWidth(view, id, w));
    };
    el.addEventListener("pointermove", onMove);
    el.addEventListener("lostpointercapture", end, { once: true });
  };
  const fit = (id: TableColumn) => {
    let w = 0;
    scroller.current?.querySelectorAll<HTMLElement>(`[data-col="${id}"] [data-fit]`).forEach((el) => {
      const r = document.createRange();
      r.selectNodeContents(el);
      const kids = [...el.querySelectorAll<HTMLElement>(".truncate")].reduce((n, k) => n + k.scrollWidth - k.clientWidth, 0);
      w = Math.max(w, el.scrollWidth, r.getBoundingClientRect().width + kids);
    });
    if (w) onView(withWidth(view, id, Math.max(w + (id === "title" ? 60 : 24), 72)));
  };

  // -------------------------------------------------------------------- drawing

  const counts = useMemo(() => ({ shown: shownRows.length, open: rows.filter((r) => isOpenRow(r.task)).length }), [shownRows, rows]);
  const tools: ToolbarProps = {
    view: { ...view, filters, group },
    onView,
    projects: all ? projects : null,
    hasNoProject: all && rows.some((r) => !r.task.project_id),
    shared: p.shared,
    tags,
    tagCounts: useMemo(() => countTags(p.tasks.filter((t) => filters.status === "all" || (filters.status === "open") === isOpenRow(t))), [p.tasks, filters.status]),
    shown: counts.shown,
    total: rows.length,
    selecting,
    onSelect: () => bulk.start(),
  };
  const drawn = new Set<number>();
  for (let i = range.from; i < Math.min(range.to, lines.length); i++) drawn.add(i);
  const ringAt = lineAt.get(ring.row);
  if (ringAt !== undefined) drawn.add(ringAt);
  const editTask = edit && !isAddRow(edit.row) ? byId.get(edit.row) : undefined;
  const popCol = edit && editTask && edit.col !== "title" ? edit.col : null;
  const sticky = topGroup ? lines[lineAt.get(topGroup) ?? -1] : undefined;
  const none = shownRows.length === 0;
  const started = filterCount(filters) === 0;

  const groupLine = (l: Extract<Line, { kind: "group" }>) => (
    <span className="sticky flex h-full w-fit items-center px-2.5 text-[13px] font-bold leading-5 text-primary" style={{ left: phone ? 0 : (lefts.get("title") ?? 0) }}>
      <span className="max-w-[60vw] truncate">{l.label}</span>
      <span className="ml-1.5 shrink-0"> · {l.count}</span>
    </span>
  );

  // The tags being picked are saved when the picker closes.
  const tagNames = useRef<string[] | null>(null);
  const [, redrawTags] = useState(0);
  const closeEditor = (toCell: boolean) => {
    if (popCol === "tags" && editTask && tagNames.current) saveTags(editTask, tagNames.current);
    tagNames.current = null;
    closeEdit(toCell);
  };
  const pick = (fn: () => void) => () => {
    fn();
    closeEditor(true);
  };
  const editor =
    popCol && editTask && edit ? (
      popCol === "priority" ? (
        <PriorityEditor value={editTask.priority} title={phone ? null : undefined} onPick={(v) => pick(() => savePriority(editTask, v))()} />
      ) : popCol === "due" ? (
        <DueEditor task={editTask} now={now} initial={edit.initial} phone={phone} onPick={(v) => pick(() => saveDue(editTask, v))()} />
      ) : popCol === "project" ? (
        <ProjectEditor value={editTask.project_id} projects={p.targets} title={phone ? null : undefined} onPick={(v) => pick(() => saveProject(editTask, v))()} />
      ) : popCol === "assignee" ? (
        <AssigneeEditor
          task={editTask}
          me={me}
          title={phone ? null : undefined}
          onPick={(who) =>
            pick(() => {
              if ((who?.id ?? null) === (editTask.assignee_id ?? null) || !editTask.project_id) return;
              const vars = { taskId: editTask.task_id, projectId: editTask.project_id, assigneeId: who?.id ?? null };
              save(editTask, "assignee", { assignee_id: vars.assigneeId, assignee_username: who?.name ?? null }, () => setAssignee.mutateAsync(vars));
            })()
          }
        />
      ) : popCol === "tags" ? (
        <TagPicker
          value={tagNames.current ?? tagsOfRow(editTask, tags).map((t) => t.name)}
          tags={tags}
          onChange={(names) => {
            tagNames.current = names;
            redrawTags((n) => n + 1);
          }}
        />
      ) : null
    ) : null;

  const menuChoices = (t: ITask): Choice[] => {
    const act = (fn: () => void) => () => {
      setMenu(null);
      // A dialog opened from here gives the focus back to the cell.
      focusCell(ring);
      fn();
    };
    const hint = (id: ShortcutId) => keyText(id) ?? undefined;
    return [
      { key: "open", label: "Open task", onPick: act(() => p.onOpen(t)) },
      { key: "star", label: t.starred ? "Unstar" : "Star", hint: hint("star"), onPick: act(() => starFromMenu(t)) },
      { key: "select", label: TABLE_COPY.select, hint: hint("pick"), onPick: act(() => pickRow(t.task_id)) },
      ...(!lockOf(t, "project") && p.targets.some((x) => x.project_id !== t.project_id) ? [{ key: "move", label: "Move to project…", onPick: act(() => setMoving(t)) }] : []),
      ...(canDeleteTask(t) ? [{ key: "delete", label: "Delete", hint: hint("trash"), danger: true, onPick: act(() => p.onDelete(t)) }] : []),
    ];
  };
  const starFromMenu = (t: ITask) => {
    hold(t);
    const patch = { taskId: t.task_id, templateId: seriesOf(t), to: !t.starred };
    // The hook is for one task that stays; this one is picked from a menu that closes.
    void settled(qc.getMutationCache().build(qc, setTaskStarOptions(qc, me, t.task_id)).execute(patch)).then((r) => {
      if (!r.ok) failed(r.failure);
    });
    focusCell({ row: t.task_id, col: phone ? "title" : "star" });
  };

  return (
    <SelectScope api={bulk}>
    <div className="flex min-w-0 flex-col gap-4">
      {p.heading(counts)}
      <SelectBar api={bulk} />
      {selecting ? null : (
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-3 max-md:flex-nowrap max-md:gap-2">
        <div className="flex min-w-0 flex-wrap items-center gap-3">{p.lead}</div>
        {phone ? <TableToolsPhone {...tools} /> : <TableTools {...tools} />}
      </div>
      )}

      <div className="relative overflow-hidden rounded-card border border-border bg-surface-raised">
        <div
          ref={scroller}
          onScroll={() => {
            endPress();
            readScroll(true);
          }}
          style={{ maxHeight: `max(320px, calc(100dvh - ${phone ? 270 : all ? 310 : 390}px))`, scrollPaddingTop: headH + (group === "none" ? 0 : rowH), scrollPaddingLeft: frozenWidth }}
          className="relative overflow-auto overscroll-x-contain [scrollbar-color:var(--border-strong)_transparent]"
        >
          {/* eslint-disable-next-line jsx-a11y/interactive-supports-focus -- one of its cells is the tab stop */}
          <div
            role="grid"
            aria-label={all ? TABLE_COPY.allProjects : (projects[0]?.title ?? TABLE_COPY.tab)}
            aria-rowcount={lines.length + 1}
            aria-colcount={cols.length + (gutter ? 1 : 0)}
            aria-multiselectable={selecting || undefined}
            aria-describedby={`${uid}-keys`}
            style={{ width }}
            className="select-none font-body [-webkit-touch-callout:none]"
            onKeyDown={onKeyDown}
            onPaste={onPaste}
            onPointerDown={onPointerDown}
            onPointerMove={(e) => {
              const s = pressed.current;
              if (s && Math.hypot(e.clientX - s.x, e.clientY - s.y) > 8) endPress();
            }}
            onPointerUp={endPress}
            onPointerCancel={endPress}
            onClickCapture={(e) => {
              if (!swallow.current) return;
              swallow.current = false;
              e.preventDefault();
              e.stopPropagation();
            }}
            onClick={onClick}
            onContextMenu={(e) => {
              const line = (e.target as HTMLElement).closest<HTMLElement>("[data-line]");
              if (!line?.dataset.line || !byId.has(line.dataset.line) || (e.target as HTMLElement).closest("input:not([type=checkbox])")) return;
              e.preventDefault();
              endPress();
              if (menu) return;
              const at = e.clientX || e.clientY ? null : cellEl(ring)?.getBoundingClientRect();
              openMenu(line.dataset.line, at ? at.left + 8 : e.clientX, at ? at.bottom : e.clientY);
            }}
            onFocus={(e) => {
              inside.current = true;
              const pos = posOf(e.target);
              if (pos && !edit && (pos.row !== active?.row || pos.col !== active?.col)) setActive(pos);
            }}
            onBlur={(e) => {
              const to = e.relatedTarget as Node | null;
              if (!to || scroller.current?.contains(to)) return;
              inside.current = false;
              setNote(null);
              if (!edit) release((_id, timed) => !timed);
            }}
          >
            <div role="rowgroup" className="sticky top-0 z-20">
              <div role="row" aria-rowindex={1} data-line={HEAD_ROW} style={{ height: headH }} className="flex border-b border-border bg-surface-raised">
                {gutter ? (
                  <div role="columnheader" aria-label="Select" style={{ width: gutter }} className="sticky left-0 z-[2] shrink-0 bg-inherit">
                    {selecting ? (
                      <button
                        type="button"
                        role="checkbox"
                        aria-checked={bulk.picked.length === 0 ? false : bulk.picked.length === lineTasks.length ? true : "mixed"}
                        aria-label="Select all tasks"
                        onClick={() => bulk.setMany(lineTasks, bulk.picked.length < lineTasks.length)}
                        className="grid h-full w-full place-items-center focus-visible:[outline-style:solid] focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-focus-ring"
                      >
                        <BoxMark on={bulk.picked.length === lineTasks.length} mixed={bulk.picked.length > 0 && bulk.picked.length < lineTasks.length} />
                      </button>
                    ) : null}
                  </div>
                ) : null}
                {cols.map((c) => {
                  const left = lefts.get(c.id);
                  const field = canSort(c.id) ? c.id : null;
                  const dir = field && view.sort?.field === field ? view.sort.dir : null;
                  const on = ring.row === HEAD_ROW && ring.col === c.id;
                  return (
                    <div
                      key={c.id}
                      role="columnheader"
                      aria-sort={field ? (dir === "asc" ? "ascending" : dir === "desc" ? "descending" : "none") : undefined}
                      style={{ width: c.width, left }}
                      className={cn("group/head relative shrink-0 border-r border-border bg-inherit", left !== undefined && "sticky z-[2]", !field && "border-r-0", c.id === "title" && edge && "shadow-[6px_0_8px_-6px_rgb(0_0_0/.25)]")}
                    >
                      <button
                        type="button"
                        data-cell=""
                        data-col={c.id}
                        tabIndex={on ? 0 : -1}
                        aria-disabled={!field || undefined}
                        onClick={() => {
                          setActive({ row: HEAD_ROW, col: c.id });
                          if (field) onView({ ...view, sort: nextSort(view.sort, field) });
                        }}
                        className={cn(
                          "flex h-full w-full items-center gap-1 overflow-hidden px-2.5 text-left text-xs font-bold leading-4 outline-none",
                          "focus-visible:[outline-style:solid] focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-focus-ring",
                          field ? "hover:text-primary" : "cursor-default justify-center px-0",
                          dir ? "text-primary" : "text-secondary"
                        )}
                      >
                        <span className="truncate">{c.label}</span>
                        {dir ? <span aria-hidden="true">{dir === "asc" ? "▲" : "▼"}</span> : null}
                      </button>
                      {phone || (c.id !== "title" && c.frozen) ? null : (
                        <span
                          aria-hidden="true"
                          title="Drag to resize, double-click to fit"
                          onPointerDown={startResize(c.id, c.width)}
                          onDoubleClick={() => fit(c.id)}
                          className="absolute inset-y-0 -right-px z-[3] w-2 cursor-col-resize touch-none hover:bg-border-strong"
                        />
                      )}
                    </div>
                  );
                })}
              </div>
              {sticky?.kind === "group" ? (
                <div aria-hidden="true" style={{ top: headH, height: rowH, width }} className="absolute left-0 border-b border-border bg-surface-sunken">
                  {groupLine(sticky)}
                </div>
              ) : null}
            </div>

            <div role="rowgroup" className="relative" style={{ height: lines.length * rowH }}>
              {[...drawn]
                .sort((a, b) => a - b)
                .map((i) => {
                  const l = lines[i];
                  const box = { top: i * rowH, height: rowH, width };
                  if (l.kind === "group")
                    return (
                      <div key={l.key} role="row" aria-rowindex={i + 2} style={box} className="absolute left-0 border-b border-border bg-surface-sunken">
                        <div role="gridcell" aria-colspan={cols.length} className="h-full">
                          {groupLine(l)}
                        </div>
                      </div>
                    );
                  const editing = edit?.row === l.key ? edit : null;
                  const mine = ring.row === l.key ? ring.col : null;
                  if (l.kind === "add")
                    return (
                      <div key={l.key} role="row" aria-rowindex={i + 2} data-line={l.key} style={box} className="absolute left-0 border-b border-border bg-surface-raised last:border-b-0">
                        <div
                          role="gridcell"
                          data-cell=""
                          data-col="title"
                          aria-colspan={cols.length}
                          aria-label={editing ? undefined : "Add a task"}
                          tabIndex={mine ? 0 : -1}
                          style={{ left: phone ? 0 : (lefts.get("title") ?? 0), width: Math.min(Math.max(cols.find((c) => c.id === "title")?.width ?? 0, 420), (room || 600) - (phone ? 0 : (lefts.get("title") ?? 0))) }}
                          className={cn(CELL, "sticky cursor-text border-r-0 text-secondary", editing && CELL_EDITING)}
                        >
                          {editing ? (
                            <AddInput
                              now={now}
                              tags={tags}
                              projects={all ? p.targets : undefined}
                              initial={editing.initial}
                              onAdd={(parsed) => addOne(parsed, l.group)}
                              onLeave={(toCell) => {
                                setEdit(null);
                                if (toCell) focusCell({ row: l.key, col: "title" });
                              }}
                              onPasteLines={askPaste(l.key)}
                            />
                          ) : (
                            <span className="truncate">
                              {TABLE_COPY.add} <span className="opacity-90">{TABLE_COPY.addHint}</span>
                            </span>
                          )}
                        </div>
                      </div>
                    );
                  const { task } = l.row;
                  const h = held.get(l.key);
                  return (
                    <TableRow
                      key={l.key}
                      task={task}
                      index={i}
                      top={box.top}
                      height={rowH}
                      width={width}
                      cols={cols}
                      lefts={lefts}
                      gutter={gutter}
                      edge={edge}
                      ctx={ctx}
                      me={me}
                      phone={phone}
                      colors={colors}
                      active={mine}
                      editing={editing?.col ?? null}
                      titleInput={
                        editing?.col === "title" ? (
                          <TitleInput
                            value={task.title}
                            initial={editing.initial}
                            onSave={(title, leave) => {
                              if (title !== null) save(task, "title", { title }, () => update.mutateAsync({ taskId: task.task_id, body: { title } }));
                              leaveTitle(l.key, leave);
                            }}
                            onCancel={() => closeEdit(true)}
                            onProblem={(m) => toast.error(m)}
                            onPasteLines={askPaste(l.key)}
                          />
                        ) : null
                      }
                      edits={edits}
                      lockOf={lockOf}
                      selected={bulk.has(l.key)}
                      note={bulk.noteOf(l.key)}
                      selecting={selecting}
                      onSelect={(range) => pickRow(l.key, range)}
                      lingering={!!h?.timed}
                      onHold={(ms) => hold(task, ms)}
                      onOpen={() => p.onOpen(task)}
                    />
                  );
                })}
            </div>
          </div>

          {none ? (
            <div className="sticky left-0 flex flex-col items-center gap-2 px-6 py-10 text-center font-body" style={{ width: room || undefined }}>
              {rows.length === 0 ? (
                <>
                  <p className="font-heading text-lg leading-6 text-primary [font-weight:var(--w-heading)]">{TABLE_COPY.empty}</p>
                  <p className="text-sm leading-5 text-secondary">{archived ? TABLE_COPY.emptyArchived : TABLE_COPY.emptyBody}</p>
                </>
              ) : (
                <>
                  <p className="font-heading text-lg leading-6 text-primary [font-weight:var(--w-heading)]">{started ? TABLE_COPY.noneOpen : TABLE_COPY.noMatch}</p>
                  <p className="max-w-full break-words text-sm leading-5 text-secondary">{started ? TABLE_COPY.noneOpenBody : filterWordsOf(filters, ctx)}</p>
                  {/* Only open tasks is where a table starts, so there is nothing to clear there. */}
                  <Button
                    variant="secondary"
                    className="mt-1"
                    onClick={() => onView({ ...view, filters: { ...defaultView(view.list).filters, ...(started ? { status: "all" as const } : {}) } })}
                  >
                    {started ? TABLE_COPY.showDone : TABLE_COPY.clearFilters}
                  </Button>
                </>
              )}
            </div>
          ) : null}
        </div>
        <span
          ref={counter}
          aria-hidden="true"
          style={{ opacity: 0 }}
          className="pointer-events-none absolute bottom-3 right-4 z-20 rounded-full border border-border bg-surface-raised px-3 py-1 font-body text-xs leading-4 text-primary shadow-raised transition-opacity duration-base"
        />
      </div>

      <p id={`${uid}-keys`} className="sr-only">
        Arrow keys move between cells. Enter edits, Escape cancels, Space ticks or stars. Control plus Enter opens the whole task. C opens its comments, outside the title and due date. While selecting, Space picks the row and Shift with an arrow picks more.
      </p>
      <div aria-live="polite" className="sr-only">
        {live}
      </div>

      {/* The editor under its cell; on a phone it is a sheet. */}
      {phone ? (
        <Sheet
          open={!!editor}
          onOpenChange={(o) => !o && closeEditor(true)}
          side="bottom"
          label={popCol ? (EDITOR_TITLE[popCol] ?? "") : ""}
          closeText={popCol === "tags" ? "Done" : undefined}
          closeLabel="Close"
          header={
            <span className="min-w-0 truncate font-heading text-base leading-6 [font-weight:var(--w-heading)]">
              {popCol ? EDITOR_TITLE[popCol] : ""} · {editTask?.title}
            </span>
          }
          onCloseAutoFocus={(e) => e.preventDefault()}
        >
          <div className="max-h-[70dvh] overflow-y-auto pb-2">{editor}</div>
        </Sheet>
      ) : (
        <Popover open={!!editor} onOpenChange={(o) => !o && closeEditor(false)}>
          <PopoverAnchor virtualRef={anchor as React.RefObject<HTMLElement>} />
          <PopoverContent
            align="start"
            sideOffset={2}
            aria-label={popCol ? EDITOR_TITLE[popCol] : undefined}
            className={cn(PANEL, popCol === "due" ? "w-[300px]" : popCol === "tags" ? "w-[290px]" : "w-[240px]")}
            onEscapeKeyDown={(e) => {
              e.preventDefault();
              closeEditor(true);
            }}
            onInteractOutside={(e) => {
              if (anchor.current?.contains(e.target as Node)) e.preventDefault();
            }}
            onOpenAutoFocus={(e) => e.preventDefault()}
            onCloseAutoFocus={(e) => e.preventDefault()}
          >
            {editor}
          </PopoverContent>
        </Popover>
      )}

      {/* Why a cell is locked, or a title too long for its cell. */}
      <Popover open={!!note && !edit && !menu} onOpenChange={(o) => !o && setNote(null)}>
        <PopoverAnchor virtualRef={anchor as React.RefObject<HTMLElement>} />
        <PopoverContent
          align="start"
          sideOffset={4}
          onOpenAutoFocus={(e) => e.preventDefault()}
          onCloseAutoFocus={(e) => e.preventDefault()}
          onEscapeKeyDown={(e) => {
            e.preventDefault();
            setNote(null);
          }}
          className="pointer-events-none w-auto max-w-[min(420px,90vw)] break-words rounded-control border-transparent bg-text-primary px-2.5 py-1.5 font-body text-[13px] font-semibold leading-5 [background:var(--text-primary)] [color:var(--surface-raised)]"
        >
          {note}
        </PopoverContent>
      </Popover>

      {phone ? (
        <Sheet
          open={!!menu}
          onOpenChange={(o) => !o && setMenu(null)}
          side="bottom"
          label="Task options"
          closeLabel="Close"
          header={<span className="min-w-0 truncate font-heading text-base leading-6 [font-weight:var(--w-heading)]">{menu?.task.title}</span>}
          onCloseAutoFocus={(e) => e.preventDefault()}
        >
          {menu ? <ChoiceList label="Task options" title={null} choices={menuChoices(menu.task)} /> : null}
        </Sheet>
      ) : menu ? (
        <Popover open onOpenChange={(o) => !o && setMenu(null)}>
          <PopoverAnchor virtualRef={{ current: { getBoundingClientRect: () => new DOMRect(menu.x, menu.y, 0, 0) } }} />
          <PopoverContent
            align="start"
            sideOffset={2}
            aria-label={`Options for ${menu.task.title}`}
            className={cn(PANEL, "w-[210px]")}
            onOpenAutoFocus={(e) => e.preventDefault()}
            onCloseAutoFocus={(e) => e.preventDefault()}
            onEscapeKeyDown={(e) => {
              e.preventDefault();
              setMenu(null);
              focusCell(ring);
            }}
          >
            <ChoiceList label="Task options" title={null} choices={menuChoices(menu.task)} />
          </PopoverContent>
        </Popover>
      ) : null}

      <Dialog
        open={!!moving}
        onOpenChange={(o) => !o && setMoving(null)}
        title="Move to project"
        onCloseAutoFocus={toRing}
        description={moving ? `“${moving.title}” lands at the top of the project you pick.` : undefined}
        footer={
          <Button variant="secondary" onClick={() => setMoving(null)}>
            Cancel
          </Button>
        }
      >
        {moving ? (
          <fieldset disabled={busy} className="m-0 border-0 p-0">
            <ProjectEditor
              title={null}
              value={null}
              projects={p.targets.filter((x) => x.project_id !== moving.project_id)}
              onPick={(to) => void moveOne(moving, to)}
            />
          </fieldset>
        ) : null}
      </Dialog>

      <Dialog
        open={!!pasted}
        onOpenChange={(o) => !o && !busy && setPasted(null)}
        title={addTasksText(pasted?.titles.length ?? 0)}
        onCloseAutoFocus={toRing}
        description="Each line you pasted becomes a task."
        footer={
          <>
            <Button variant="ghost" disabled={busy} onClick={() => setPasted(null)}>
              Cancel
            </Button>
            <Button disabled={busy} onClick={() => void addPasted()}>
              {busy ? "Adding…" : "Add"}
            </Button>
          </>
        }
      >
        <ul className="flex flex-col gap-1 font-body text-sm leading-5 text-primary">
          {pasted?.titles.slice(0, 6).map((t, i) => (
            <li key={i} className="truncate">
              {t}
            </li>
          ))}
          {pasted && pasted.titles.length > 6 ? <li className="text-secondary">and {pasted.titles.length - 6} more</li> : null}
        </ul>
      </Dialog>
    </div>
    </SelectScope>
  );
}
