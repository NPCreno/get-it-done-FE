import type { ITask } from "@/app/interface/ITask";
import { LINK_COPY } from "@/lib/links";
import { openLinkPicker, runLinksJob } from "@/lib/linksPanel";
import { tasksText } from "@/lib/tags";

/** FEAT-32: what "Order" does to the selected tasks, which are in the order of the list. */
export function orderChoices(picked: readonly ITask[]): { key: string; label: string; onPick: () => void }[] {
  const ids = [...new Set(picked.flatMap((t) => [...(t.links?.after ?? []), ...(t.links?.before ?? [])].map((l) => l.id)))];
  return [
    ...(picked.length > 1
      ? [
          {
            key: "line",
            label: LINK_COPY.orderAs,
            onPick: () =>
              runLinksJob({
                kind: "add",
                links: picked.slice(1).map((t, i) => ({ before: picked[i].task_id, after: t.task_id })),
                said: `${tasksText(picked.length)} now come one after the other`,
              }),
          },
        ]
      : []),
    { key: "after", label: LINK_COPY.allAfter, onPick: () => openLinkPicker(picked, "after") },
    { key: "before", label: LINK_COPY.allBefore, onPick: () => openLinkPicker(picked, "before") },
    ...(ids.length ? [{ key: "remove", label: LINK_COPY.removeAll, onPick: () => runLinksJob({ kind: "remove", ids, said: `Links of ${tasksText(picked.length)} removed` }) }] : []),
  ];
}
