"use client";
import { createContext, useContext, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { TaskToastContext } from "@/app/components/tasks/useTaskDone";
import type { ITask } from "@/app/interface/ITask";
import type { ToastController } from "@/hooks/toastController";
import { claim, isCovered, keysNow, pressed } from "@/lib/shortcutStore";
import { BULK_COPY, BULK_KEYS, MORE_BULK_KEYS, rangeOf, selectedText, type BulkAction } from "@/lib/bulkSelect";

const TYPING = "input:not([type=checkbox]):not([type=radio]), textarea, select, [contenteditable=true]";
const TYPED_CELL = "[data-col=title], [data-col=due]";
const LIVE_IDLE_MS = 400;

/** Beside a row after an action: "Not saved", or the lock of a task that can't be deleted. */
export type RowNote = "failed" | "locked";

export interface BulkApi {
  /** Tasks are being selected. */
  on: boolean;
  /** Every task that can be selected, folded ones too. */
  rows: readonly ITask[];
  picked: readonly ITask[];
  has: (id: string) => boolean;
  selectable: (id: string) => boolean;
  noteOf: (id: string) => RowNote | undefined;
  /** The rows closing after Done. */
  folding: ReadonlySet<string> | null;
  fold: (ids: ReadonlySet<string> | null) => void;
  busy: boolean;
  setBusy: (busy: boolean) => void;
  start: (id?: string) => void;
  stop: () => void;
  toggle: (id: string, range?: boolean) => void;
  /** Shift with an arrow: everything from the last picked row (else `from`) to this one. */
  extendTo: (id: string, from: string) => void;
  setMany: (tasks: readonly ITask[], on: boolean) => void;
  /** What is selected once an action ended, and the notes beside the rows. Does nothing when the mode was left. */
  settle: (ids: readonly string[], note?: RowNote) => void;
  say: (text: string) => void;
  live: string;
  /** The bar runs the actions; the keys reach it here. */
  bar: React.RefObject<((a: BulkAction) => void) | null>;
  archived: boolean;
  toast: ToastController | null;
}

export const SelectContext = createContext<BulkApi | null>(null);
export const useSelect = () => useContext(SelectContext);

interface Options {
  /** What can be selected, in the order it is drawn. */
  rows: readonly ITask[];
  /** Off: no S key, and a selection ends (another tab is showing). */
  enabled?: boolean;
  archived?: boolean;
  /** For a list that provides the toast itself; else it is the one around it. */
  toast?: ToastController;
  /** The table draws only the rows in sight and moves its own ring. */
  table?: { order: readonly string[]; onStart: () => void; onStop: () => void };
}

const boxes = () => [...document.querySelectorAll<HTMLElement>("[data-select-box]")];
const NO_NOTES: ReadonlyMap<string, RowNote> = new Map();

/** FEAT-28: selecting tasks in one list. Holds what is selected and the keys; the bar (its own chunk) acts on it. */
export function useBulkSelect({ rows, enabled = true, archived = false, toast: own, table }: Options): BulkApi {
  const around = useContext(TaskToastContext);
  const toast = own ?? around;
  const [selected, setSelected] = useState<ReadonlySet<string> | null>(null);
  const [notes, setNotes] = useState(NO_NOTES);
  const [folding, fold] = useState<ReadonlySet<string> | null>(null);
  const [busy, setBusy] = useState(false);
  const [live, setLive] = useState("");
  const anchor = useRef<{ id: string; base: ReadonlySet<string> } | null>(null);
  const bar = useRef<((a: BulkAction) => void) | null>(null);
  // Nothing left to select (or another tab): the mode is over, and doesn't come back with the next task.
  if (selected !== null && (!enabled || rows.length === 0)) {
    setSelected(null);
    setNotes(NO_NOTES);
  }
  const on = selected !== null && enabled && rows.length > 0;
  const ids = useMemo(() => new Set(rows.map((t) => t.task_id)), [rows]);

  const api = useMemo<BulkApi>(() => {
    const say = (text: string) => setLive((was) => (was === text ? `${text}\u00a0` : text));
    const order = () => table?.order ?? boxes().map((b) => b.dataset.selectBox ?? "");
    const change = (next: ReadonlySet<string>) => {
      setSelected(next);
      setNotes(NO_NOTES);
    };
    return {
      on,
      rows,
      picked: on ? rows.filter((t) => selected?.has(t.task_id)) : [],
      has: (id) => on && !!selected?.has(id),
      selectable: (id) => ids.has(id),
      noteOf: (id) => (on ? notes.get(id) : undefined),
      folding,
      fold,
      busy,
      setBusy,
      start: (id) => {
        if (!enabled || !rows.length) return;
        const first = id && ids.has(id) ? [id] : [];
        anchor.current = first.length ? { id: first[0], base: new Set(first) } : null;
        change(new Set(first));
        say(BULK_COPY.startLive(first.length));
      },
      stop: () => {
        setSelected(null);
        setNotes(NO_NOTES);
        say(BULK_COPY.offLive);
      },
      toggle: (id, range = false) => {
        if (!ids.has(id)) return;
        const next = new Set(selected ?? []);
        if (range && anchor.current) {
          for (const x of rangeOf(order(), anchor.current.id, id)) if (ids.has(x)) next.add(x);
        } else {
          if (!next.delete(id)) next.add(id);
          anchor.current = { id, base: next };
        }
        change(next);
      },
      extendTo: (id, from) => {
        const start = (anchor.current ??= { id: from, base: selected ?? new Set<string>() });
        change(new Set([...start.base, ...rangeOf(order(), start.id, id).filter((x) => ids.has(x))]));
      },
      setMany: (tasks, to) => {
        const next = new Set(selected ?? []);
        for (const t of tasks) if (to) next.add(t.task_id);
          else next.delete(t.task_id);
        anchor.current = null;
        change(next);
      },
      settle: (list, note) => {
        anchor.current = null;
        setSelected((was) => (was === null ? null : new Set(list)));
        setNotes(note ? new Map(list.map((id) => [id, note])) : NO_NOTES);
      },
      say,
      live,
      bar,
      archived,
      toast,
    };
  }, [on, rows, ids, selected, notes, folding, busy, live, enabled, archived, table, toast]);

  const now = useRef({ api, table });
  useLayoutEffect(() => {
    now.current = { api, table };
  });

  // "5 selected", once the picking has paused.
  const count = api.picked.length;
  const said = useRef(0);
  useEffect(() => {
    if (!on) {
      said.current = 0;
      return;
    }
    if (count === said.current) return;
    const t = setTimeout(() => {
      said.current = count;
      now.current.api.say(selectedText(count));
    }, LIVE_IDLE_MS);
    return () => clearTimeout(t);
  }, [on, count]);

  // The focus follows the mode: into the rows, and back to the Select button.
  const wasOn = useRef(false);
  useEffect(() => {
    if (wasOn.current === on) return;
    wasOn.current = on;
    if (on) said.current = now.current.api.picked.length;
    const root = document.documentElement;
    if (on) root.dataset.selecting = "";
    else delete root.dataset.selecting;
    const t = requestAnimationFrame(() => {
      const { table: grid, api: a } = now.current;
      if (grid) return on ? grid.onStart() : grid.onStop();
      const row = a.picked[0]?.task_id;
      const el = on ? (boxes().find((b) => b.dataset.selectBox === row) ?? boxes()[0]) : document.querySelector<HTMLElement>("[data-select-start]");
      const at = document.activeElement;
      // A click elsewhere (a link, a field) keeps the focus it took.
      if (on || !at || at === document.body || at.closest("[data-bulk-bar], [data-task-id]")) el?.focus({ preventScroll: true });
    });
    return () => cancelAnimationFrame(t);
  }, [on]);
  useEffect(() => () => void delete document.documentElement.dataset.selecting, []);

  // On the document, before React: a row's own S, E and arrows wait while tasks are being selected.
  useEffect(() => {
    if (!enabled) return;
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (e.defaultPrevented || e.isComposing || !target?.closest || target.closest(TYPING) || isCovered()) return;
      const { api: a, table: grid } = now.current;
      const key = e.key.length === 1 ? e.key.toLowerCase() : e.key;
      const mine = () => {
        e.preventDefault();
        e.stopPropagation();
      };
      const plain = !e.ctrlKey && !e.metaKey && !e.altKey;
      if (!a.on) {
        const id = a.rows.length ? pressed(e) : null;
        // In the table a letter on a title or a date starts an edit, and the grid picks its own rows.
        if (id === "select" && !target.closest(TYPED_CELL)) {
          claim(e, id);
          a.start();
        } else if (id === "pick" && !target.closest("[role=grid]")) {
          const at = target.closest<HTMLElement>("[data-task-id]")?.dataset.taskId;
          if (!at || !a.selectable(at)) return;
          claim(e, id);
          a.start(at);
        }
        return;
      }
      if (key === "Escape") {
        mine();
        a.stop();
        return;
      }
      if (key === "a" && (e.ctrlKey || e.metaKey) && !e.altKey && !e.shiftKey) {
        mine();
        a.setMany(a.rows, true);
        return;
      }
      if (e.altKey && key.startsWith("Arrow") && target.closest("[data-task-id]")) return mine();
      const own = pressed(e);
      if (own === "select") {
        claim(e, own);
        a.stop();
        return;
      }
      // The timeline’s keys mean nothing here.
      const free = !own || own.startsWith("tl");
      const action = free ? (plain && keysNow().shortcuts.single ? MORE_BULK_KEYS[key] : undefined) : BULK_KEYS[own];
      if (action) {
        if (!free) claim(e, own);
        else mine();
        if (!e.repeat) a.bar.current?.(action);
        return;
      }
      if (grid && own !== "pick") return;
      if (grid) {
        const line = target.closest<HTMLElement>("[data-line]")?.dataset.line;
        if (!line || !a.selectable(line)) return;
        claim(e, "pick");
        a.toggle(line, e.shiftKey);
        return;
      }
      // A task's own keys wait.
      if (own === "rename" || own === "comment" || own === "move") return mine();
      if (!plain) return;
      const row = target.closest<HTMLElement>("[data-select-row]");
      const id = row?.querySelector<HTMLElement>("[data-select-box]")?.dataset.selectBox;
      if (!row || !id) return;
      if (own === "pick" || ((key === " " || key === "Enter") && target === row)) {
        if (own) claim(e, own);
        else mine();
        a.toggle(id, e.shiftKey);
      } else if (key === "ArrowDown" || key === "ArrowUp") {
        mine();
        const all = boxes();
        const next = all[all.findIndex((b) => b.dataset.selectBox === id) + (key === "ArrowDown" ? 1 : -1)];
        if (e.shiftKey) {
          if (!a.has(id)) a.toggle(id);
          if (next?.dataset.selectBox) a.extendTo(next.dataset.selectBox, id);
        }
        next?.focus();
      } else if (["Delete", "Backspace"].includes(key)) mine(); // a card's own keys
    };
    document.addEventListener("keydown", onKey, true);
    return () => document.removeEventListener("keydown", onKey, true);
  }, [enabled]);

  return api;
}
