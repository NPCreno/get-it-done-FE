"use client";
import { useCallback, useContext, useMemo, useRef, useState, type KeyboardEvent } from "react";
import { starFocus } from "@/app/components/stars/useTaskStar";
import { TaskToastContext } from "@/app/components/tasks/useTaskDone";
import type { SortDir, SortField } from "@/app/contracts/enums";
import type { ListSort } from "@/app/contracts/responses";
import { isUserFacing } from "@/lib/apiClient";
import { useSaveSort, useTaskSorts } from "@/lib/query/sorts";
import { failureOf } from "@/lib/query/unwrap";
import {
  SORT_COPY,
  defaultDir,
  defaultSort,
  mergeOrder,
  moveInGroup,
  movedText,
  placesOf,
  sortGroups,
  sortSummary,
  type Place,
  type SortGroup,
  type SortRow,
} from "@/lib/taskSort";

export interface ListSortApi<T extends SortRow = SortRow> {
  /** "Today", a project's title, "Starred everywhere": the list's name in the reorder mode. */
  name: string;
  sort: ListSort;
  /** The user has picked a sort for this list. */
  picked: boolean;
  /** The groups in the order they show, sorted. */
  groups: SortGroup<T>[];
  rows: T[];
  places: ReadonlyMap<string, Place>;
  /** False until the saved order is known (or when it can't be read): nothing can be moved then. */
  ready: boolean;
  /** What a drag into another group says. */
  edgeText: string;
  setSort: (field: SortField, dir?: SortDir) => void;
  /** One task to a place in its own group (from 0). Returns the new place from 1, or null when nothing moves. */
  place: (taskId: string, index: number, how: "drag" | "button") => number | null;
  /** The whole order at once (the reorder mode's Done). */
  saveOrder: (ids: string[]) => void;
  /** Alt ↑ / Alt ↓ on a row. */
  onRowKeyDown: (e: KeyboardEvent<HTMLElement>, taskId: string) => void;
  /** The live region's words. */
  live: string;
  say: (text: string) => void;
  /** Changes on every move that isn't a drag: the rows slide then. */
  moves: number;
}

/**
 * FEAT-23: one list's sort. A move in any sort shows at once and turns the list to Manual, keeping the order on
 * screen; the page's toast says so, with Undo. `groups` are the list's fixed groups (pinned and the rest, or
 * projects), unsorted; pass every row of the list, also the ones a tab hides.
 */
export function useListSort<T extends SortRow>({
  list,
  name,
  groups: raw,
  edgeText = SORT_COPY.pinnedEdge,
}: {
  list: string;
  name: string;
  groups: readonly SortGroup<T>[];
  edgeText?: string;
}): ListSortApi<T> {
  const toast = useContext(TaskToastContext);
  const all = useTaskSorts();
  const { mutateAsync } = useSaveSort(list);
  // The change just made, shown until its save settles: the cache takes it a moment later, and a dropped row must
  // not jump back in between.
  const [local, setLocal] = useState<ListSort | null>(null);
  const seq = useRef(0);
  const [live, setLive] = useState("");
  const [moves, setMoves] = useState(0);

  const cached = all?.find((s) => s.list === list) ?? null;
  const saved = local?.list === list ? local : cached;
  const sort = useMemo(() => saved ?? defaultSort(list), [saved, list]);
  const groups = useMemo(() => sortGroups(raw, saved), [raw, saved]);
  const places = useMemo(() => placesOf(groups), [groups]);
  const rows = useMemo(() => groups.flatMap((g) => g.rows), [groups]);
  const ready = all !== undefined;

  // The live region reads a text again only when it changes.
  const say = useCallback((text: string) => setLive((t) => (t === text ? `${text}\u00a0` : text)), []);

  const run = useCallback(
    (next: ListSort, sendOrder: boolean, failed: string, quiet: boolean) => {
      const mine = ++seq.current;
      setLocal(next);
      const { field, dir, order } = next;
      void mutateAsync({ list, field, dir, ...(sendOrder ? { order } : {}) })
        .catch((error: unknown) => {
          const failure = failureOf(error);
          if (!isUserFacing(failure)) {
            if (!quiet) toast?.close();
            return;
          }
          toast?.show({
            title: failed,
            tone: "error",
            action: { label: SORT_COPY.retry, onAction: () => run(next, sendOrder, failed, quiet) },
          });
        })
        .finally(() => {
          if (seq.current === mine) setLocal(null);
        });
    },
    [list, mutateAsync, toast]
  );

  const saveOrder = useCallback(
    (ids: string[]) => {
      const before = sort;
      const switched = before.field !== "manual";
      run({ list, field: "manual", dir: "asc", order: mergeOrder(ids, before.order) }, true, SORT_COPY.orderFailed, !switched);
      if (switched)
        toast?.show({
          title: SORT_COPY.manualNow,
          tone: "success",
          action: {
            label: SORT_COPY.undo,
            onAction: () => {
              setMoves((n) => n + 1);
              run(before, true, SORT_COPY.sortFailed, true);
              say(`${SORT_COPY.sortedBy} ${sortSummary(before)}`);
            },
          },
        });
    },
    [list, run, say, sort, toast]
  );

  const setSort = useCallback(
    (field: SortField, dir: SortDir = defaultDir(field)) => {
      if (saved?.field === field && (field === "manual" || saved.dir === dir)) return;
      // Manual for the first time starts from what is on screen.
      const first = field === "manual" && sort.order.length === 0;
      const next = { list, field, dir, order: first ? rows.map((r) => r.task_id) : sort.order };
      run(next, first, SORT_COPY.sortFailed, true);
      say(`${SORT_COPY.sortedBy} ${sortSummary(next)}`);
    },
    [list, rows, run, saved, say, sort.order]
  );

  const place = useCallback(
    (taskId: string, index: number, how: "drag" | "button") => {
      const moved = ready ? moveInGroup(groups, taskId, index) : null;
      if (!moved) return null;
      if (how === "button") {
        // The row's element moves, which takes the focus from the control inside it: the list gives it back.
        const active = document.activeElement as HTMLElement | null;
        starFocus.el = active && active !== document.body ? active : null;
        setMoves((n) => n + 1);
        say(movedText(moved.position));
      }
      saveOrder(moved.ids);
      return moved.position;
    },
    [groups, ready, saveOrder, say]
  );

  const onRowKeyDown = useCallback(
    (e: KeyboardEvent<HTMLElement>, taskId: string) => {
      if (!e.altKey || e.ctrlKey || e.metaKey || e.shiftKey || (e.key !== "ArrowUp" && e.key !== "ArrowDown")) return;
      const target = e.target as HTMLElement;
      if (!e.currentTarget.contains(target) || target.closest("input, textarea, select, [contenteditable=true]")) return;
      const at = places.get(taskId);
      if (!at) return;
      e.preventDefault();
      place(taskId, at.index + (e.key === "ArrowUp" ? -1 : 1), "button");
    },
    [place, places]
  );

  return { name, sort, picked: saved !== null, groups, rows, places, ready, edgeText, setSort, place, saveOrder, onRowKeyDown, live, say, moves };
}
