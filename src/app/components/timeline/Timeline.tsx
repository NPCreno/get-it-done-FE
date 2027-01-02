"use client";
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import { ChevronDown, ChevronRight, Search } from "lucide-react";
import { ShowLinksButton } from "@/app/components/boards/BoardLinks";
import { Popover, PopoverAnchor, PopoverContent, PopoverTrigger } from "@/app/components/shadcn/popover";
import { ChoiceList, type Choice } from "@/app/components/table/TableEditors";
import { useTaskDone } from "@/app/components/tasks/useTaskDone";
import { Button } from "@/app/components/ui/button";
import { Tabs } from "@/app/components/ui/controls";
import { Input } from "@/app/components/ui/field";
import { Sheet } from "@/app/components/ui/overlay";
import type { ITask } from "@/app/interface/ITask";
import type { ToastController } from "@/hooks/toastController";
import { useMediaQuery } from "@/hooks/useMediaQuery";
import { useNow } from "@/hooks/useNow";
import { useShowLinks } from "@/lib/boardLinks";
import { LINK_COPY, edgesOf } from "@/lib/links";
import { openLinkPicker } from "@/lib/linksPanel";
import { useSharingEnabled } from "@/lib/sharing";
import { runTaskKey } from "@/app/components/shortcuts/rowKeys";
import { claim, pressed } from "@/lib/shortcutStore";
import {
  GROUPS, GROUP_LABELS, MONTHS_LONG, ZOOM_LABELS, barName, byDate, columnWidth, datesOf, dayLabel, dayNumber, dayOf, firstOfMonth, homeDay, isOldDone, isPoint,
  laterDays, lateBy, lateText, lengthOf, mondayOf, monthDay, monthOf, pulled, rangeOf, readTimelineView, rowsOf, sameSpan, shifted, spanOf, spokenSpan, startsTooEarly,
  tipText, titleSide, weekdayOf, weekdayShort, writeTimelineView, yearOf,
  type Day, type Grip, type Span, type TimelineView, type Zoom,
} from "@/lib/timeline";
import { cn } from "@/lib/utils";
import { DatesPanel } from "./DatesPanel";
import { BAR_H, INSIDE, TimelineRow, type BarBox } from "./TimelineRow";
import { useBarDrag } from "./useBarDrag";
import { useTimelineSave } from "./useTimelineSave";

const PHONE = "(max-width: 767px)";
const HEAD_H = 58;
/** Redrawn in steps of this many pixels of scrolling. */
const STEP = 24;
/** Keys that follow each other within this time are saved as one change. */
const KEYS_MS = 700;
const TOOL = "min-h-11 px-3.5 [font-size:13px] md:min-h-9";
const POP = "w-auto rounded-card border-border bg-surface-raised text-primary shadow-overlay";

const widths = new Map<string, number>();
let pen: CanvasRenderingContext2D | null | undefined;
/** A title's width as it is drawn. */
function textWidth(text: string, family: string): number {
  const key = `${family}|${text}`;
  let w = widths.get(key);
  if (w === undefined) {
    pen ??= document.createElement("canvas").getContext("2d");
    if (pen) pen.font = `600 14px ${family}`;
    w = Math.ceil(pen?.measureText(text).width ?? text.length * 8);
    if (widths.size > 2000) widths.clear();
    widths.set(key, w);
  }
  return w;
}

type Pop = { kind: "dates" | "menu"; id: string } | null;

/** FEAT-33: one project's tasks over time. Bars for tasks with a first day, points for the rest, a tray for those without a date. */
export function Timeline({ tasks, archived, shared, toast, lead, onOpen }: {
  tasks: readonly ITask[];
  archived: boolean;
  shared: boolean;
  toast: ToastController;
  lead: ReactNode;
  onOpen: (task: ITask) => void;
}) {
  const phone = useMediaQuery(PHONE);
  const sharing = useSharingEnabled();
  const now = useNow();
  const today = dayOf(now);
  const [view, setViewState] = useState<TimelineView>(readTimelineView);
  const setView = (v: TimelineView) => {
    setViewState(v);
    writeTimelineView(v);
  };
  const zoom: Zoom = phone && view.zoom === "days" ? "weeks" : view.zoom;
  const group = view.group === "assignee" && !shared ? "none" : view.group;
  const [folded, setFolded] = useState<ReadonlySet<string>>(new Set());
  const [query, setQuery] = useState("");
  const [groupOpen, setGroupOpen] = useState(false);
  const [live, setLive] = useState("");
  const announce = useCallback((text: string) => setLive((was) => (was === text ? `${text}\u00a0` : text)), []);
  const { drawn, draw, undraw, save, saveMany, back, dialog } = useTimelineSave(toast, announce);

  const root = useRef<HTMLDivElement>(null);
  const scroller = useRef<HTMLDivElement>(null);
  const tray = useRef<HTMLDivElement>(null);
  const search = useRef<HTMLInputElement>(null);

  // ------------------------------------------------------------------ the tasks
  const saved = useMemo(() => new Map(tasks.map((t) => [t.task_id, t])), [tasks]);
  const current = useRef(saved);
  useEffect(() => {
    current.current = saved;
  }, [saved]);
  const q = query.trim().toLowerCase();
  const shown = useMemo(
    () =>
      tasks
        .map((t) => {
          const d = drawn.get(t.task_id);
          return d === undefined ? t : { ...t, ...(d ? datesOf(d, t.due_date) : { due_date: null, start_date: null }) };
        })
        .filter((t) => !q || t.title.toLowerCase().includes(q)),
    [tasks, drawn, q]
  );
  const oldDone = useMemo(() => shown.filter((t) => isOldDone(t, today)).length, [shown, today]);
  const dated = shown.filter((t) => spanOf(t) && !(view.hideDone && isOldDone(t, today)));
  const undated = shown.filter((t) => !spanOf(t) && t.status !== "Complete");
  // The order is worked out when the tasks or the view change, not when one moves: a bar stays in its row.
  const datedKey = dated.map((t) => t.task_id).sort().join();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const order = useMemo(() => new Map([...dated].sort(byDate).map((t, i) => [t.task_id, i])), [datedKey, view]);
  const rowHeight = phone ? 52 : 44;
  const rows = rowsOf([...dated].sort((a, b) => (order.get(a.task_id) ?? 0) - (order.get(b.task_id) ?? 0)), { group, folded, today, rowHeight });
  const taskRows = rows.flatMap((r) => (r.kind === "task" ? [r] : []));
  const height = rows.length ? rows[rows.length - 1].top + rows[rows.length - 1].height : rowHeight * 2;
  const overdue = taskRows.filter((r) => !r.task.repeat && lateBy(r.task, today) > 0);

  // ------------------------------------------------------------------- the days
  const [size, setSize] = useState({ width: 0, height: 0, family: "sans-serif" });
  useLayoutEffect(() => {
    const el = scroller.current;
    if (!el) return;
    const read = () => setSize({ width: el.clientWidth, height: el.clientHeight, family: getComputedStyle(el).fontFamily });
    read();
    const ro = new ResizeObserver(read);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  const column = columnWidth(zoom, size.width || 1000, phone);
  const range = useMemo(() => {
    const spans = tasks.flatMap((t) => spanOf(t) ?? []);
    return rangeOf([...spans, ...[...drawn.values()].flatMap((s) => s ?? [])], today);
  }, [tasks, drawn, today]);
  const full = (range.to - range.from + 1) * column;
  const x = (day: Day) => (day - range.from) * column;

  const [scroll, setScroll] = useState({ left: 0, top: 0 });
  /** The day at the left edge (with a fraction), so a new width or zoom keeps its place. */
  const leftDay = useRef<number | null>(null);
  const onScroll = () => {
    const el = scroller.current;
    if (!el) return;
    leftDay.current = range.from + el.scrollLeft / column;
    const at = { left: Math.round(el.scrollLeft / STEP) * STEP, top: Math.round(el.scrollTop / STEP) * STEP };
    setScroll((s) => (s.left === at.left && s.top === at.top ? s : at));
  };
  const home = homeDay(zoom, today);
  useLayoutEffect(() => {
    if (!size.width || !scroller.current) return;
    scroller.current.scrollLeft = ((leftDay.current ?? home) - range.from) * column;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [column, range.from, size.width > 0]);
  const goTo = (day: Day, smooth = true) => scroller.current?.scrollTo({ left: x(day), behavior: smooth && !window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "smooth" : "auto" });
  const setZoom = (z: Zoom) => {
    // With today in sight the new zoom opens around it, else where it was.
    const left = leftDay.current ?? home;
    if (today >= left - 1 && today <= left + size.width / column) leftDay.current = homeDay(z, today);
    setView({ ...view, zoom: z });
  };
  const sight = { left: scroll.left, right: scroll.left + (size.width || 1000) };
  const firstSeen = Math.max(range.from, range.from + Math.floor((sight.left - 200) / column));
  const lastSeen = Math.min(range.to, range.from + Math.ceil((sight.right + 200) / column));
  const days: Day[] = [];
  for (let d = firstSeen; d <= lastSeen; d++) days.push(d);

  // ------------------------------------------------------------------ one at a time
  const [active, setActive] = useState<string | null>(null);
  const tabStop = taskRows.some((r) => r.key === active) ? active : (taskRows[0]?.key ?? null);
  const [pop, setPop] = useState<Pop>(null);
  const [shaking, setShaking] = useState<string | null>(null);
  const barOf = (id: string) => root.current?.querySelector<HTMLElement>(`[data-bar="${CSS.escape(id)}"], [data-chip="${CSS.escape(id)}"]`) ?? null;
  const reveal = (span: Span, top: number) => {
    const el = scroller.current;
    if (!el) return;
    if (x(span.from) < el.scrollLeft || x(span.to + 1) > el.scrollLeft + el.clientWidth) el.scrollLeft = x(span.from) - column;
    if (top < el.scrollTop) el.scrollTop = top;
    else if (top + rowHeight > el.scrollTop + el.clientHeight - HEAD_H) el.scrollTop = top + rowHeight - el.clientHeight + HEAD_H;
  };
  const focusRow = useRef<string | null>(null);
  useEffect(() => {
    const id = focusRow.current;
    const el = id && barOf(id);
    if (!el) return;
    focusRow.current = null;
    el.focus({ preventScroll: true });
  });

  // ---------------------------------------------------------------------- moving
  const shake = (id: string) => {
    setShaking(id);
    setTimeout(() => setShaking(null), 450);
    toast.show({ title: "Archived projects can’t change.", tone: "warning" });
    announce("Archived projects can’t change.");
  };
  const { drag, press, justDragged } = useBarDrag({
    scroller,
    tray,
    first: range.from,
    column,
    locked: archived,
    onLocked: shake,
    onLift: (t) => setActive(t.task_id),
    onDrop: (t, next) => {
      if (next) setActive(t.task_id);
      save(current.current.get(t.task_id) ?? t, next);
    },
  });

  /** Days changed with the keys, not saved yet. */
  const keyed = useRef<{ id: string; span: Span; timer: ReturnType<typeof setTimeout> } | null>(null);
  const flush = useCallback(() => {
    const k = keyed.current;
    if (!k) return;
    clearTimeout(k.timer);
    keyed.current = null;
    const task = current.current.get(k.id);
    if (task) save(task, k.span);
  }, [save]);
  const flushLast = useRef(flush);
  useEffect(() => {
    flushLast.current = flush;
  }, [flush]);
  // Leaving the page saves what the keys did.
  useEffect(() => () => flushLast.current(), []);
  const nudge = (task: ITask, grip: Grip, by: number) => {
    if (archived) return shake(task.task_id);
    if (task.repeat && grip !== "move") return announce("A repeating task takes one day.");
    if (keyed.current && keyed.current.id !== task.task_id) flush();
    const at = keyed.current?.span ?? spanOf(task);
    if (!at) return;
    const span = pulled(at, grip, by);
    if (sameSpan(span, at)) return;
    clearTimeout(keyed.current?.timer);
    keyed.current = { id: task.task_id, span, timer: setTimeout(flush, KEYS_MS) };
    draw(task.task_id, span);
    announce(spokenSpan(task.title, span));
    const row = taskRows.find((r) => r.key === task.task_id);
    if (row) reveal(span, row.top);
  };
  const openDates = (id: string) => {
    flush();
    if (archived) return shake(id);
    setPop({ kind: "dates", id });
  };

  const onBarKey = (e: KeyboardEvent, task: ITask) => {
    const id = task.task_id;
    const at = taskRows.findIndex((r) => r.key === id);
    const go = (to: number) => {
      const row = taskRows[to];
      if (!row) return;
      flush();
      focusRow.current = row.key;
      setActive(row.key);
      reveal(row.span, row.top);
    };
    if (e.ctrlKey || e.metaKey) return;
    const side = e.key === "ArrowLeft" ? -1 : e.key === "ArrowRight" ? 1 : 0;
    if (side) nudge(task, e.shiftKey ? "due" : e.altKey ? "start" : "move", side);
    else if (e.altKey) return;
    else if (e.key === "ArrowUp") go(at - 1);
    else if (e.key === "ArrowDown") go(at + 1);
    else if (e.key === "Home") go(0);
    else if (e.key === "End") go(taskRows.length - 1);
    else if (e.key === "Enter") openDates(id);
    else if (e.key === " ") {
      flush();
      onOpen(current.current.get(id) ?? task);
    } else if (e.key === "Escape") {
      if (keyed.current?.id === id) {
        clearTimeout(keyed.current.timer);
        keyed.current = null;
        undraw(id);
        announce("Put back.");
      } else if (back.current?.id === id) back.current.undo();
      else return;
    } else return;
    e.preventDefault();
    e.stopPropagation();
  };
  const onRootKey = (e: KeyboardEvent) => {
    if (e.defaultPrevented || (e.target as Element).closest("input, textarea, select, [role=dialog]")) return;
    const id = pressed(e.nativeEvent);
    const z = id && ({ tlDays: phone ? "weeks" : "days", tlWeeks: "weeks", tlMonths: "months" } as Partial<Record<typeof id, Zoom>>)[id];
    if (z) setZoom(z);
    else if (id === "tlToday") goTo(home);
    else if (id === "search") search.current?.focus();
    else {
      // The keys of a task, on its bar.
      const at = (e.target as Element).closest<HTMLElement>("[data-bar], [data-chip]");
      const task = at && current.current.get(at.dataset.bar ?? at.dataset.chip ?? "");
      if (!id || !task || (archived && id !== "comment")) return;
      if (id === "due") openDates(task.task_id);
      else if (!runTaskKey(id, task, sharing)) return;
    }
    if (id) claim(e, id);
  };

  // ------------------------------------------------------------------- drawing
  const box = (s: Span): BarBox =>
    isPoint(s, zoom) ? { left: x(s.from) + (lengthOf(s) * column) / 2 - BAR_H / 2, width: BAR_H } : { left: x(s.from) + 2, width: lengthOf(s) * column - 4 };
  const spanNow = (r: { key: string; span: Span }): Span => (drag?.id === r.key ? (drag.now ?? drag.was ?? r.span) : r.span);
  const boxes = new Map(taskRows.map((r) => [r.key, { ...box(spanNow(r)), mid: r.top + r.height / 2, span: spanNow(r) }]));
  const edges = useMemo(() => edgesOf(tasks), [tasks]);
  const showLinks = useShowLinks(edges.length);
  const lines = showLinks
    ? edges.flatMap((e) => {
        const [a, b] = [boxes.get(e.from), boxes.get(e.to)];
        return a && b ? [{ ...e, early: !e.over && b.span.from < a.span.to, a, b }] : [];
      })
    : [];
  const top = scroll.top - 200;
  const bottom = scroll.top + (size.height || 600) + 200;
  const drawnRows = rows.filter((r) => (r.top + r.height >= top && r.top <= bottom) || r.key === tabStop || r.key === drag?.id);
  const scrolls = height + HEAD_H > size.height + 1 && size.height > 0;

  const noted = taskRows.find((r) => r.key === active);
  const early = noted && !archived ? startsTooEarly(noted.task, spanNow(noted), (id) => boxes.get(id)?.span.to ?? null) : null;
  const popTask = pop ? saved.get(pop.id) : undefined;
  const popSpan = pop ? (drawn.get(pop.id) ?? (popTask ? spanOf(popTask) : null)) : null;
  const closePop = () => setPop(null);
  const backToBar = (e: Event) => {
    const el = pop && barOf(pop.id);
    e.preventDefault();
    (el ?? (active ? barOf(active) : null))?.focus({ preventScroll: true });
  };

  const moveBy = (task: ITask, by: number) => {
    const s = spanOf(task);
    closePop();
    if (s) save(task, shifted(s, by));
  };
  const panel = !pop || !popTask ? null : pop.kind === "dates" ? (
    <DatesPanel
      key={pop.id}
      value={popSpan}
      now={now}
      oneDay={!!popTask.repeat}
      phone={phone}
      onCancel={closePop}
      onSave={(next) => {
        closePop();
        setActive(pop.id);
        save(popTask, next);
      }}
    />
  ) : (
    <QuickMenu
      task={popTask}
      locked={archived}
      links={sharing && !archived}
      dated={!!popSpan}
      onDates={() => openDates(pop.id)}
      onMove={(by) => moveBy(popTask, by)}
      onOpen={() => {
        closePop();
        onOpen(popTask);
      }}
      onClose={closePop}
    />
  );

  return (
    // eslint-disable-next-line jsx-a11y/no-static-element-interactions -- shortcuts for what its buttons do
    <div ref={root} onKeyDown={onRootKey} className="flex min-w-0 flex-col gap-3 font-body">
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
        {lead}
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative max-sm:basis-full">
            <Search aria-hidden="true" strokeWidth={2} className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-secondary" />
            <Input
              ref={search}
              type="search"
              aria-label="Search this timeline"
              placeholder="Search"
              value={query}
              autoComplete="off"
              onChange={(e) => setQuery(e.target.value)}
              onKeyDown={(e) => {
                if (e.key !== "Escape") return;
                e.stopPropagation();
                if (query) setQuery("");
                else if (tabStop) barOf(tabStop)?.focus();
              }}
              className="min-h-11 pl-9 text-sm md:min-h-9 md:w-40"
            />
          </div>
          <Button variant="secondary" className={TOOL} data-key="tlToday" data-key-text="Go to today" onClick={() => goTo(home)}>
            Today
          </Button>
          <Popover open={groupOpen} onOpenChange={setGroupOpen}>
            <PopoverTrigger asChild>
              <Button variant="secondary" className={TOOL}>
                {`Group: ${GROUP_LABELS[group]}`}
                <ChevronDown aria-hidden="true" strokeWidth={2} className="!size-4" />
              </Button>
            </PopoverTrigger>
            <PopoverContent align="end" className={cn(POP, "w-52 p-1.5")}>
              <ChoiceList
                label="Group by"
                choices={GROUPS.filter((g) => g !== "assignee" || shared).map((g) => ({
                  key: g,
                  label: GROUP_LABELS[g],
                  current: g === group,
                  onPick: () => {
                    setView({ ...view, group: g });
                    setFolded(new Set());
                    setGroupOpen(false);
                  },
                }))}
              />
            </PopoverContent>
          </Popover>
          {oldDone ? (
            <Button variant="secondary" className={TOOL} onClick={() => setView({ ...view, hideDone: !view.hideDone })}>
              {view.hideDone ? `Show done (${oldDone})` : "Hide done"}
            </Button>
          ) : null}
          <ShowLinksButton tasks={saved} />
          <Tabs
            label="Zoom"
            items={(phone ? (["weeks", "months"] as const) : (["days", "weeks", "months"] as const)).map((z) => ({ value: z, label: phone ? ZOOM_LABELS[z].slice(0, -1) : ZOOM_LABELS[z] }))}
            value={zoom}
            onValueChange={(v) => setZoom(v as Zoom)}
            tabClassName="px-3 md:min-h-8 md:[font-size:13px]"
          />
        </div>
      </div>

      {overdue.length > 2 && !archived ? (
        <p className="flex flex-wrap items-center gap-x-2 text-sm leading-5 text-secondary">
          {`${overdue.length} overdue ·`}
          <Button
            variant="text"
            onClick={() =>
              saveMany(
                overdue.flatMap((r) => {
                  const task = saved.get(r.key);
                  return task ? [{ task, next: shifted(r.span, today - r.span.to) }] : [];
                }),
                `${overdue.length} tasks moved to today`
              )
            }
          >
            Move all to today
          </Button>
        </p>
      ) : null}

      <div className="relative">
        <div
          ref={scroller}
          role="group"
          aria-label={`Timeline, ${taskRows.length} ${taskRows.length === 1 ? "task" : "tasks"}`}
          onScroll={onScroll}
          className="relative max-h-[max(340px,calc(100dvh-330px))] overflow-auto overscroll-x-contain rounded-card border border-border bg-surface-raised md:max-h-[max(360px,calc(100dvh-300px))]"
        >
          <Head days={days} zoom={zoom} column={column} x={x} full={full} today={today} />
          <div className="relative" style={{ width: full, height }}>
            <div aria-hidden="true" className="absolute inset-0">
              {days.map((d) => {
                const edge = zoom === "days" || (zoom === "weeks" ? weekdayOf(d) === 0 : dayNumber(d) === 1);
                const weekend = zoom !== "months" && weekdayOf(d) > 4;
                return edge || weekend ? <span key={d} className={cn("absolute inset-y-0", edge && "border-l border-border", weekend && "bg-surface-sunken opacity-60")} style={{ left: x(d), width: column }} /> : null;
              })}
              {drag && !drag.was && drag.now ? <span className="absolute inset-y-0 bg-accent-subtle" style={{ left: x(drag.now.to), width: column }} /> : null}
              <span className="absolute inset-y-0 w-0.5 -translate-x-1/2 bg-accent" style={{ left: x(today) + column / 2 }} />
            </div>
            {lines.length ? <Lines lines={lines} width={full} height={height} /> : null}
            {drawnRows.map((r) => {
              if (r.kind === "group")
                return (
                  <div key={`g:${r.key}`} className="absolute left-0 flex items-center border-b border-border bg-surface-raised" style={{ top: r.top, height: r.height, width: full }}>
                    <button
                      type="button"
                      aria-expanded={!r.folded}
                      onClick={() =>
                        setFolded((f) => {
                          const next = new Set(f);
                          if (!next.delete(r.key)) next.add(r.key);
                          return next;
                        })
                      }
                      className="sticky left-1 flex min-h-8 items-center gap-1.5 rounded-control px-2 text-sm font-bold leading-5 focus-visible:[outline-style:solid] focus-visible:outline-2 focus-visible:outline-focus-ring"
                    >
                      {r.folded ? <ChevronRight aria-hidden="true" strokeWidth={2} className="size-4" /> : <ChevronDown aria-hidden="true" strokeWidth={2} className="size-4" />}
                      {`${r.label} · ${r.count}`}
                    </button>
                  </div>
                );
              const span = spanNow(r);
              const bar = box(span);
              const point = isPoint(span, zoom);
              const moving = drag?.id === r.key;
              const late = lateBy(r.task, today);
              const off = moving ? null : bar.left + bar.width < sight.left ? "left" : bar.left > sight.right ? "right" : null;
              const width = textWidth(r.task.title, size.family) + (late ? textWidth(lateText(late), size.family) + 26 : 0);
              const side = point ? titleSide({ ...bar, width: 0 }, width + bar.width, sight, INSIDE) : titleSide(bar, width, sight, INSIDE + (r.task.repeat ? 20 : 0) + (archived ? 20 : 0));
              const task = saved.get(r.key) ?? r.task;
              return (
                <TimelineRow
                  key={r.key}
                  task={r.task}
                  name={barName(r.task, span, today, archived)}
                  top={r.top}
                  height={r.height}
                  bar={bar}
                  point={point}
                  side={side}
                  full={full}
                  late={late ? lateText(late) : null}
                  locked={archived}
                  noGrips={!!r.task.repeat}
                  lifted={moving}
                  ghost={moving && drag.was && !sameSpan(drag.was, drag.now) ? box(drag.was) : null}
                  tip={moving ? (drag.overTray ? "No date" : tipText(span, drag.grip)) : null}
                  later={r.task.repeat && r.task.status !== "Complete" ? laterDays(r.task.repeat, lastSeen).filter((d) => d >= firstSeen && d !== span.to).map((d) => box({ from: d, to: d })) : []}
                  off={off}
                  tabStop={r.key === tabStop}
                  shaking={shaking === r.key}
                  onPress={(e) => {
                    flush();
                    press(e, r.task);
                  }}
                  onOpen={() => {
                    if (justDragged.current) return;
                    if (phone) setPop({ kind: "menu", id: r.key });
                    else onOpen(task);
                  }}
                  onMenu={(e) => {
                    e.preventDefault();
                    flush();
                    setActive(r.key);
                    setPop({ kind: "menu", id: r.key });
                  }}
                  onKey={(e) => onBarKey(e, r.task)}
                  onFocus={() => setActive(r.key)}
                  onFind={() => {
                    setActive(r.key);
                    goTo(span.from - Math.floor(size.width / column / 4));
                  }}
                />
              );
            })}
            {taskRows.length ? null : (
              <p className="sticky left-0 flex h-full items-center px-4 text-sm leading-5 text-secondary" style={{ width: size.width || "100%" }}>
                {q ? "No task here matches that." : undated.length ? "Nothing has a date yet. Drag a task up from below, or open it to add a due date." : "No tasks with a date yet."}
              </p>
            )}
          </div>
        </div>
        {/* Where the rows with work today are, when not all of them fit. */}
        {scrolls ? (
          <div aria-hidden="true" className="pointer-events-none absolute right-0.5 w-1.5" style={{ top: HEAD_H, bottom: 12 }}>
            {taskRows.map((r) =>
              r.span.from <= today && r.span.to >= today && r.task.status !== "Complete" ? <span key={r.key} className="absolute h-1 w-full rounded-full bg-accent-fill" style={{ top: `${(r.top / height) * 100}%` }} /> : null
            )}
          </div>
        ) : null}
      </div>

      {early && noted ? (
        <p className="flex flex-wrap items-center gap-x-2 text-sm leading-5">
          <span>{`Starts before “${early.title}” is done (due ${dayLabel(early.due)}). Saved anyway.`}</span>
          <Button
            variant="text"
            onClick={() => {
              flush();
              const task = current.current.get(noted.key);
              if (task) save(task, shifted(noted.span, early.due + 1 - noted.span.from));
            }}
          >
            Move after it
          </Button>
        </p>
      ) : null}

      {undated.length || drag?.was ? (
        <div
          ref={tray}
          role="group"
          aria-label={`No date, ${undated.length} ${undated.length === 1 ? "task" : "tasks"}`}
          className={cn("flex min-h-[52px] flex-wrap items-center gap-2 rounded-card border border-dashed border-border-strong px-3 py-2", drag?.overTray && "bg-accent-subtle [border-color:var(--text-primary)]")}
        >
          <span className="text-sm font-bold leading-5">{`No date · ${undated.length}`}</span>
          {undated.map((t) => (
            <button
              key={t.task_id}
              type="button"
              data-chip={t.task_id}
              aria-haspopup="dialog"
              aria-label={`${t.title}, no date`}
              onPointerDown={(e) => press(e, t)}
              onClick={() => {
                if (!justDragged.current) openDates(t.task_id);
              }}
              onKeyDown={(e) => {
                if (e.key !== " ") return;
                e.preventDefault();
                onOpen(saved.get(t.task_id) ?? t);
              }}
              onKeyUp={(e) => e.key === " " && e.preventDefault()}
              onContextMenu={(e) => {
                e.preventDefault();
                setPop({ kind: "menu", id: t.task_id });
              }}
              className={cn(
                "max-w-[260px] cursor-grab select-none truncate rounded-control border border-border bg-surface-raised px-3 py-1.5 text-sm leading-5 [-webkit-touch-callout:none] max-md:min-h-11",
                "focus-visible:[outline-style:solid] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus-ring",
                drag?.id === t.task_id && "opacity-40"
              )}
            >
              {t.title}
            </button>
          ))}
          {archived ? null : <span className="ml-auto text-[13px] leading-5 text-secondary max-md:hidden">{drag?.was ? "Drop here for no date" : "Drag onto a day, or open a task to add a due date"}</span>}
        </div>
      ) : null}

      {drag && !drag.was ? (
        <div aria-hidden="true" className="pointer-events-none fixed z-40 flex flex-col items-start gap-1" style={{ left: drag.x + 8, top: drag.y - 44 }}>
          <span className="max-w-[260px] truncate rounded-control border border-border-strong bg-surface-raised px-3 py-1.5 text-sm font-semibold leading-5 shadow-raised">
            {drag.now ? `${drag.task.title} · ${dayLabel(drag.now.to)}` : drag.task.title}
          </span>
        </div>
      ) : null}

      {phone ? (
        <Sheet
          open={!!panel}
          onOpenChange={(o) => !o && closePop()}
          side="bottom"
          label={pop?.kind === "dates" ? `Dates of ${popTask?.title ?? ""}` : (popTask?.title ?? "")}
          header={<span className="min-w-0 truncate text-base font-bold leading-6">{popTask?.title}</span>}
          closeLabel="Close"
          onCloseAutoFocus={backToBar}
        >
          <div className="px-1">{panel}</div>
        </Sheet>
      ) : (
        <Popover open={!!panel} onOpenChange={(o) => !o && closePop()}>
          <PopoverAnchor virtualRef={{ current: { getBoundingClientRect: () => (pop && barOf(pop.id)?.getBoundingClientRect()) || new DOMRect() } }} />
          <PopoverContent
            key={pop ? `${pop.kind}:${pop.id}` : "none"}
            align="start"
            collisionPadding={12}
            aria-label={pop?.kind === "dates" ? `Dates of ${popTask?.title ?? ""}` : `Options for ${popTask?.title ?? ""}`}
            onOpenAutoFocus={(e) => e.preventDefault()}
            onCloseAutoFocus={backToBar}
            className={cn(POP, "max-h-[var(--radix-popover-content-available-height)] overflow-y-auto", pop?.kind === "dates" ? "w-[320px] p-3.5" : "w-60 p-1.5")}
          >
            {panel}
          </PopoverContent>
        </Popover>
      )}
      {dialog}
      <p role="status" aria-live="polite" className="sr-only">
        {live}
      </p>
    </div>
  );
}

/** The days along the top; it stays while the rows scroll. */
function Head({ days, zoom, column, x, full, today }: { days: readonly Day[]; zoom: Zoom; column: number; x: (d: Day) => number; full: number; today: Day }) {
  const label = "absolute whitespace-nowrap text-[13px] font-bold leading-5";
  const groups = zoom === "days" ? [] : [...new Set(days.map(zoom === "weeks" ? mondayOf : firstOfMonth))];
  return (
    <div aria-hidden="true" className="sticky top-0 z-[5] border-b border-border bg-surface-raised" style={{ width: full, height: HEAD_H }}>
      {today >= days[0] && today <= days[days.length - 1] && zoom !== "months" ? <span className="absolute bottom-0 bg-accent-subtle" style={{ left: x(today), width: column, top: zoom === "days" ? 0 : 20 }} /> : null}
      {groups.map((g) => {
        const end = zoom === "weeks" ? g + 7 : firstOfMonth(g + 32);
        return (
          <div key={g} className="absolute top-0 border-l border-border" style={{ left: x(g), width: (end - g) * column, height: 22 }}>
            <span className="sticky left-2 inline-block whitespace-nowrap px-2 text-[13px] font-bold leading-5">
              {zoom === "weeks" ? `Week of ${monthDay(g)}` : `${MONTHS_LONG[monthOf(g)]}${yearOf(g) === yearOf(today) ? "" : ` ${yearOf(g)}`}`}
            </span>
          </div>
        );
      })}
      {days.map((d) => {
        if (zoom === "months")
          return [1, 8, 15, 22, 29].includes(dayNumber(d)) ? (
            <span key={d} className="absolute bottom-1 border-l border-border pl-1 text-xs leading-5 text-secondary" style={{ left: x(d) }}>
              {dayNumber(d)}
            </span>
          ) : null;
        if (zoom === "days")
          return (
            <span key={d} className="absolute bottom-0 flex flex-col justify-end border-l border-border pb-1.5 pl-2 leading-5" style={{ left: x(d), width: column, height: HEAD_H }}>
              <span className="text-xs text-secondary">{weekdayShort(d)}</span>
              <span className="text-sm font-bold">{monthDay(d)}</span>
            </span>
          );
        return (
          <span key={d} className={cn("absolute bottom-0.5 flex flex-col items-center text-xs leading-[17px] text-secondary", d === today && "font-bold text-primary")} style={{ left: x(d), width: column }}>
            <span>{weekdayShort(d)[0]}</span>
            <span>{dayNumber(d)}</span>
          </span>
        );
      })}
      <span className={cn(label, "z-[1] -translate-x-1/2 rounded-[5px] bg-[var(--text-primary)] px-1.5 text-[11px] leading-4 text-[var(--surface-raised)]")} style={{ left: x(today) + column / 2, top: 3 }}>
        Today
      </span>
    </div>
  );
}

interface Line {
  id: string;
  over: boolean;
  early: boolean;
  a: BarBox & { mid: number };
  b: BarBox & { mid: number };
}
/** From a task's end to the start of the one that comes after it. */
function Lines({ lines, width, height }: { lines: readonly Line[]; width: number; height: number }) {
  return (
    <svg aria-hidden="true" width={width} height={height} className="pointer-events-none absolute left-0 top-0 z-[1] overflow-visible">
      {lines.map((l) => {
        const [x1, x2] = [l.a.left + l.a.width, l.b.left - 3];
        const pull = Math.max(28, Math.min(80, Math.abs(x2 - x1) / 2));
        const color = l.early ? "var(--text-primary)" : "var(--text-secondary)";
        return (
          <g key={l.id} data-line={l.id} data-early={l.early || undefined} fill="none" stroke={color} strokeWidth={l.early ? 2.5 : 1.5} opacity={l.over ? 0.45 : 1}>
            <path strokeDasharray="5 4" d={`M${x1} ${l.a.mid}C${x1 + pull} ${l.a.mid} ${x2 - pull} ${l.b.mid} ${x2} ${l.b.mid}`} />
            <path d={`M${x2 - 6} ${l.b.mid - 5}L${x2} ${l.b.mid}L${x2 - 6} ${l.b.mid + 5}`} strokeLinecap="round" strokeLinejoin="round" />
          </g>
        );
      })}
    </svg>
  );
}

/** A tap on a phone, or a right click: what can be done without dragging. */
function QuickMenu({ task, locked, links, dated, onDates, onMove, onOpen, onClose }: {
  task: ITask;
  locked: boolean;
  links: boolean;
  dated: boolean;
  onDates: () => void;
  onMove: (by: number) => void;
  onOpen: () => void;
  onClose: () => void;
}) {
  const { done, toggle } = useTaskDone(task);
  const choices: Choice[] = [
    ...(locked ? [] : [{ key: "dates", label: "Dates…", onPick: onDates }]),
    ...(locked || !dated
      ? []
      : [
          { key: "later", label: "Move a day later", onPick: () => onMove(1) },
          { key: "earlier", label: "Move a day earlier", onPick: () => onMove(-1) },
        ]),
    { key: "open", label: "Open task", onPick: onOpen },
    // A repeating task is ticked on its day.
    ...(task.repeat && !task.repeat.due_today && !done
      ? []
      : [
          {
            key: "done",
            label: done ? "Mark not done" : "Mark done",
            onPick: () => {
              onClose();
              toggle();
            },
          },
        ]),
    ...(links
      ? (["after", "before"] as const).map((side) => ({
          key: side,
          label: side === "after" ? LINK_COPY.mustAfter : LINK_COPY.mustBefore,
          onPick: () => {
            onClose();
            openLinkPicker([task], side);
          },
        }))
      : []),
  ];
  return <ChoiceList label={`Options for ${task.title}`} title={null} choices={choices} />;
}
