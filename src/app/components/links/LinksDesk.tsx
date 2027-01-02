"use client";
import { useEffect, type ReactNode } from "react";
import { usePathname } from "next/navigation";
import { useQueryClient } from "@tanstack/react-query";
import ToastHost from "@/app/components/ToastHost";
import { Button } from "@/app/components/ui/button";
import { Dialog, Sheet } from "@/app/components/ui/overlay";
import type { LinkChoice } from "@/app/contracts/links";
import { useMediaQuery } from "@/hooks/useMediaQuery";
import { useToastController } from "@/hooks/useToastController";
import { isUserFacing } from "@/lib/apiClient";
import { doneQuestion, type LinkSide } from "@/lib/links";
import { linksAskDone, runLinksJob, takeLinksJobs, useLinksAsk, useLinksJobs, type LinksJob, type LinkTask } from "@/lib/linksPanel";
import { addLinks, removeLinks, restoreLinks } from "@/lib/query/links";
import { useSessionUserId } from "@/lib/query/queries";
import { failureOf } from "@/lib/query/unwrap";
import { tasksText } from "@/lib/tags";
import { LinkPicker } from "./LinkPicker";
import OrderBox from "./OrderBox";

/** "Publish launch post now comes after Draft launch post" */
const saidOf = (tasks: readonly LinkTask[], c: LinkChoice, side: LinkSide) =>
  `${tasks.length === 1 ? tasks[0].title : tasksText(tasks.length)} now ${tasks.length === 1 ? "comes" : "come"} ${side} ${c.title}`;

/** What `LinksHost` loads. */
export default function LinksDesk() {
  const qc = useQueryClient();
  const userId = useSessionUserId() ?? "";
  const toast = useToastController();
  const ask = useLinksAsk();
  const jobs = useLinksJobs();
  const pathname = usePathname();

  useEffect(() => {
    const failed = (e: unknown, retry?: () => void) => {
      const f = failureOf(e);
      if (!isUserFacing(f)) return;
      // The server says why: a circle, too many links, or an undo that came too late.
      const [title, ...rest] = f.kind === "api" && (f.status === 409 || f.status === 400) ? f.message.split(/(?<=\.) /) : [];
      if (title) toast.error(title, rest.join(" ") || undefined);
      else toast.failure(f, retry && { label: "Retry", onAction: retry });
    };
    const run = async (job: LinksJob) => {
      try {
        if (job.kind === "add") {
          const added = await addLinks(qc, userId, job.links);
          if (!added.length) return toast.success("Already linked");
          const ids = added.map((l) => l.id);
          toast.success(job.said, undefined, { label: "Undo", onAction: () => void removeLinks(qc, userId, ids).catch(failed) });
        } else {
          const gone = await removeLinks(qc, userId, job.ids);
          if (gone.length) toast.success(job.said, undefined, { label: "Undo", onAction: () => void restoreLinks(qc, userId, gone).catch(failed) });
        }
      } catch (e) {
        failed(e, () => void run(job));
      }
    };
    for (const job of takeLinksJobs()) void run(job);
  }, [jobs, qc, toast, userId]);

  // Another page: what was asked there is over.
  useEffect(() => linksAskDone, [pathname]);

  const pick = ask?.kind === "pick" ? ask : null;
  const list = ask?.kind === "list" ? ask : null;
  const sure = ask?.kind === "done" ? ask : null;
  const question = sure ? doneQuestion(sure.waits) : null;
  return (
    <>
      <ToastHost controller={toast} />
      <Panel open={!!pick} title={pick ? (pick.tasks.length === 1 ? pick.tasks[0].title : tasksText(pick.tasks.length)) : ""}>
        {pick ? (
          <LinkPicker
            key={pick.n}
            tasks={pick.tasks}
            side={pick.side}
            onPick={(c, side) => {
              linksAskDone();
              runLinksJob({
                kind: "add",
                links: pick.tasks.map((t) => (side === "after" ? { before: c.task_id, after: t.task_id } : { before: t.task_id, after: c.task_id })),
                said: saidOf(pick.tasks, c, side),
              });
            }}
          />
        ) : null}
      </Panel>
      <Panel open={!!list} title={list ? `Order of ${list.task.title}` : ""}>
        {list ? <OrderBox task={list.task} onLeave={linksAskDone} /> : null}
      </Panel>
      <Dialog
        open={!!sure}
        onOpenChange={(o) => !o && linksAskDone()}
        title={question?.title ?? ""}
        description={question?.body}
        footer={
          <>
            <Button variant="secondary" onClick={linksAskDone}>
              Not yet
            </Button>
            <Button
              onClick={() => {
                linksAskDone();
                sure?.go();
              }}
            >
              Mark done
            </Button>
          </>
        }
      />
    </>
  );
}

/** A dialog, or on a phone a sheet. */
function Panel({ open, title, children }: { open: boolean; title: string; children: ReactNode }) {
  const phone = useMediaQuery("(max-width: 767px)");
  const change = (o: boolean) => !o && linksAskDone();
  if (!phone)
    return (
      <Dialog open={open} onOpenChange={change} title={title}>
        {children}
      </Dialog>
    );
  return (
    <Sheet open={open} onOpenChange={change} side="bottom" label={title} closeLabel="Close" header={<span className="min-w-0 truncate font-heading text-base leading-6 [font-weight:var(--w-heading)]">{title}</span>}>
      <div className="max-h-[80dvh] overflow-y-auto pb-2">{children}</div>
    </Sheet>
  );
}
