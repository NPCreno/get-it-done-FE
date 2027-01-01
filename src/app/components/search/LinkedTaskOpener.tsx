"use client";
import * as React from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import type { ITask } from "@/app/interface/ITask";
import type { ToastController } from "@/hooks/toastController";
import { getActiveApiTransport } from "@/lib/apiTransport";
import { useSessionUserId } from "@/lib/query/queries";
import { upcomingSpec } from "@/lib/query/specs";
import { ALL_TIME_WINDOW } from "@/lib/query/window";
import { findLinkedTask } from "./searchModel";

export const LINKED_TASK_MISSING = {
  title: "Couldn't open that task",
  description: "It may have been deleted or moved.",
} as const;

interface LinkedTaskOpenerProps {
  /** The rows the page shows (the project page), or undefined while they load. */
  rows?: readonly ITask[];
  /** Look the task up among all of my tasks instead (Today, whose list covers about a day). */
  allMine?: boolean;
  onOpen: (task: ITask) => void;
  toast: ToastController;
}

/**
 * FEAT-20: a search result's `?task=` (and `&series=`) link opens that task's editor once the page has its rows,
 * then the parameters leave the address, so a reload or Back does not open it again. Render it inside
 * `<Suspense fallback={null}>` (it reads the search params).
 */
export default function LinkedTaskOpener({ rows, allMine = false, onOpen, toast }: LinkedTaskOpenerProps) {
  const params = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const id = useSessionUserId();
  // FEAT-29: a link to a comment opens the comments, not the task (`CommentsHost`).
  const taskId = params?.get("comment") ? null : (params?.get("task") ?? null);
  const seriesId = params?.get("series") ?? null;
  const mine = useQuery({
    ...upcomingSpec(id ?? "", ALL_TIME_WINDOW),
    enabled: allMine && !!taskId && !!id && getActiveApiTransport() === null,
  });
  const mineData = mine.data;
  const mineFailed = mine.isError;
  const candidates = React.useMemo<readonly ITask[] | undefined>(
    () => (allMine ? (mineFailed ? [] : mineData) : rows),
    [allMine, mineFailed, mineData, rows]
  );
  const handled = React.useRef<string | null>(null);

  React.useEffect(() => {
    if (!taskId) {
      handled.current = null;
      return;
    }
    if (!candidates) return;
    const key = `${taskId}|${seriesId ?? ""}`;
    if (handled.current === key) return;
    handled.current = key;
    const task = findLinkedTask(candidates, taskId, seriesId);
    if (task) onOpen(task);
    else toast.show({ ...LINKED_TASK_MISSING, tone: "warning" });
    const rest = new URLSearchParams(params?.toString() ?? "");
    rest.delete("task");
    rest.delete("series");
    const qs = rest.toString();
    router.replace(qs ? `${pathname}?${qs}` : (pathname ?? "/"), { scroll: false });
  }, [taskId, seriesId, candidates, onOpen, toast, params, pathname, router]);

  return null;
}
