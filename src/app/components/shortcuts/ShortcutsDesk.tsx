"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { useQueryClient } from "@tanstack/react-query";
import ToastHost from "@/app/components/ToastHost";
import { DuePanel } from "@/app/components/bulk/BulkPanels";
import { Popover, PopoverAnchor, PopoverContent } from "@/app/components/shadcn/popover";
import { Button } from "@/app/components/ui/button";
import { Input } from "@/app/components/ui/field";
import { ConfirmDialog, Dialog, TRASH_NOTE } from "@/app/components/ui/overlay";
import type { ITask } from "@/app/interface/ITask";
import { useToastController } from "@/hooks/useToastController";
import { isUserFacing } from "@/lib/apiClient";
import { deleteRepeatNote, planDue } from "@/lib/bulk";
import { deleteItem, dueItem, renameItem, runBulk, type BulkItem } from "@/lib/query/bulk";
import { useSessionUserId } from "@/lib/query/queries";
import { titleProblem } from "@/lib/quickAdd";
import { deskDone, useDeskAsk, useKeys, type DeskAsk } from "@/lib/shortcutStore";
import { FIXED, GROUPS, SHORTCUT_COPY, findActions, showKey, type ShortcutGroup } from "@/lib/shortcutRules";
import { focusRow } from "./rowKeys";
import { timerService } from "@/lib/timerService";
import { cn } from "@/lib/utils";

const UNDO_MS = 8_000;
const POP = "rounded-card border-border bg-surface-raised p-1.5 text-primary shadow-overlay";

/** What `ShortcutsHost` loads: the "?" sheet, and a task's name, due date and trash by key. */
export default function ShortcutsDesk() {
  const ask = useDeskAsk();
  const toast = useToastController();
  const qc = useQueryClient();
  const me = useSessionUserId() ?? "";
  const pathname = usePathname();
  const own = useRef<HTMLDivElement>(null);
  useEffect(() => deskDone, [pathname]);

  const run = async (item: BulkItem, said: string) => {
    const out = await runBulk(qc, me, [item]);
    const ok = out.ok[0];
    if (!ok) {
      if (out.failure && isUserFacing(out.failure)) toast.failure(out.failure, { label: "Retry", onAction: () => void run(item, said) });
      return;
    }
    const back = item.undo?.(ok.data);
    toast.show({ title: said, tone: "success", action: back ? { label: "Undo", onAction: () => void run(back, "Undone") } : undefined }, { displayMs: UNDO_MS });
  };
  // A newer message of the page takes the place of this one.
  useEffect(() => {
    const seen = new MutationObserver((changes) => {
      if (!toast.getSnapshot().toast) return;
      const added = changes.flatMap((c) => [...c.addedNodes]).filter((n): n is HTMLElement => n instanceof HTMLElement && n.matches("[data-toast-region]"));
      if (added.some((n) => !own.current?.contains(n))) toast.close();
    });
    seen.observe(document.body, { childList: true, subtree: true });
    return () => seen.disconnect();
  }, [toast]);

  const trash = (task: ITask) => {
    timerService.unlinkIfTask(task.task_id);
    void run(deleteItem(task), "Moved to Trash");
  };

  const task = ask && ask.kind !== "sheet" ? (ask.task as ITask) : null;
  const repeats = !!task && !!deleteRepeatNote([task], new Date());
  // One task goes at once, with Undo; a repeating one is asked about.
  const latest = useRef(trash);
  useEffect(() => {
    latest.current = trash;
  });
  const asked = ask?.n;
  const atOnce = ask?.kind === "trash" && !repeats;
  useEffect(() => {
    if (!atOnce || !task) return;
    deskDone();
    latest.current(task);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once per ask
  }, [asked, atOnce]);

  return (
    <>
      <div ref={own} className="contents">
        <ToastHost controller={toast} />
      </div>
      <Sheet open={ask?.kind === "sheet"} />
      {task && (ask?.kind === "rename" || ask?.kind === "due") ? (
        <OnRow key={ask.n} ask={ask as RowAsk} onRename={(title) => void run(renameItem(task, title), "Renamed")} onDue={(item, said) => void run(item, said)} />
      ) : null}
      <ConfirmDialog
        open={ask?.kind === "trash" && repeats}
        onOpenChange={(o) => !o && deskDone()}
        title="Move to Trash?"
        body={(task && deleteRepeatNote([task], new Date())) ?? ""}
        confirmLabel="Move to Trash"
        note={TRASH_NOTE}
        onConfirm={() => {
          deskDone();
          if (task) trash(task);
        }}
      />
    </>
  );
}

type RowAsk = Extract<DeskAsk, { kind: "rename" | "due" | "trash" }>;

/** Under the task's title: a field with its name, or the days. */
function OnRow({ ask, onRename, onDue }: { ask: RowAsk; onRename: (title: string) => void; onDue: (item: BulkItem, said: string) => void }) {
  const task = ask.task as ITask;
  const back = useRef<HTMLElement | null>(null);
  const [at] = useState(() => {
    const id = CSS.escape(task.task_id);
    const row = document.querySelector<HTMLElement>(`[data-task-id="${id}"], [data-line="${id}"], [data-bar="${id}"]`);
    return row?.querySelector<HTMLElement>("[data-row-title]") ?? row;
  });
  const [now] = useState(() => new Date());
  useEffect(() => {
    back.current = document.activeElement as HTMLElement | null;
  }, []);
  const plan = planDue([task]);
  return (
    <Popover open onOpenChange={(o) => !o && deskDone()}>
      <PopoverAnchor virtualRef={{ current: { getBoundingClientRect: () => at?.getBoundingClientRect() ?? new DOMRect(window.innerWidth / 2 - 150, window.innerHeight / 3, 300, 0) } }} />
      <PopoverContent
        align="start"
        sideOffset={6}
        collisionPadding={12}
        aria-label={`${ask.kind === "rename" ? "Rename" : "Due date of"} ${task.title}`}
        onCloseAutoFocus={(e) => {
          e.preventDefault();
          const was = back.current;
          if (was?.isConnected && was !== document.body) was.focus();
          else focusRow(document.querySelector<HTMLElement>(`[data-task-id="${CSS.escape(task.task_id)}"]`));
        }}
        className={cn(POP, ask.kind === "rename" ? "w-[min(420px,calc(100vw-24px))] p-3" : "max-h-[var(--radix-popover-content-available-height)] w-[300px] overflow-y-auto")}
      >
        {ask.kind === "rename" ? (
          <Rename
            title={task.title}
            onSave={(title) => {
              deskDone();
              if (title !== task.title) onRename(title);
            }}
          />
        ) : (
          <DuePanel
            plan={plan}
            now={now}
            title
            onPick={(to) => {
              deskDone();
              const item = dueItem(task, to.due(task));
              if (item) onDue(item, to.said(1));
            }}
          />
        )}
      </PopoverContent>
    </Popover>
  );
}

function Rename({ title, onSave }: { title: string; onSave: (title: string) => void }) {
  const [value, setValue] = useState(title);
  const [wrong, setWrong] = useState<string | null>(null);
  const field = useRef<HTMLInputElement>(null);
  useEffect(() => {
    const t = setTimeout(() => field.current?.select(), 0);
    return () => clearTimeout(t);
  }, []);
  const submit = (e: FormEvent) => {
    e.preventDefault();
    const next = value.trim().replace(/\s+/g, " ");
    const problem = titleProblem(next);
    if (problem) setWrong(problem);
    else onSave(next);
  };
  return (
    <form onSubmit={submit} className="flex flex-col gap-2 font-body">
      <div className="flex items-center gap-2">
        <Input ref={field} aria-label="Task name" aria-describedby={wrong ? "rename-wrong" : undefined} invalid={!!wrong} value={value} autoComplete="off" onChange={(e) => setValue(e.target.value)} />
        <Button type="submit">Save</Button>
      </div>
      {wrong ? (
        <p id="rename-wrong" role="alert" className="text-sm leading-5 text-error">
          {wrong}
        </p>
      ) : null}
    </form>
  );
}

const COLUMNS: readonly (readonly ShortcutGroup[])[] = [["any"], ["task"], ["lists", "timeline"]];

/** "?": every shortcut with my keys. */
function Sheet({ open }: { open: boolean }) {
  const { keys, mac, shortcuts } = useKeys();
  const [q, setQ] = useState("");
  const field = useRef<HTMLInputElement>(null);
  const want = q.trim().toLowerCase();
  const found = useMemo(() => findActions(q, keys, mac), [q, keys, mac]);
  const rowsOf = (g: ShortcutGroup) => [
    ...found.filter((a) => a.group === g).map((a) => ({ label: a.label, key: keys[a.id] && showKey(keys[a.id] as string, mac) })),
    ...FIXED.filter((f) => f.group === g && (!want || f.label.toLowerCase().includes(want) || f.key.toLowerCase() === want)).map((f) => ({ label: f.label, key: showKey(f.key, mac) as string | null })),
  ];
  const any = COLUMNS.flat().some((g) => rowsOf(g).length);
  return (
    <Dialog
      open={open}
      onOpenChange={(o) => {
        if (o) return;
        deskDone();
        setQ("");
      }}
      title={SHORTCUT_COPY.title}
      initialFocusRef={field}
      className="max-w-[860px]"
      footer={
        <>
          <p className="mr-auto self-center text-sm leading-5 text-secondary">
            {shortcuts.single ? SHORTCUT_COPY.sheetNote : SHORTCUT_COPY.sheetOff}{" "}
            <Link href="/profileSettings#shortcuts" onClick={deskDone} className="font-bold text-primary underline underline-offset-2">
              {SHORTCUT_COPY.change}
            </Link>
          </p>
          <Button variant="secondary" onClick={deskDone}>
            Close
          </Button>
        </>
      }
    >
      <Input ref={field} type="search" aria-label={SHORTCUT_COPY.find} placeholder={SHORTCUT_COPY.find} value={q} autoComplete="off" onChange={(e) => setQ(e.target.value)} />
      <div className="grid min-h-[200px] content-start gap-x-8 gap-y-5 md:grid-cols-3">
        {COLUMNS.map((groups) => (
          <div key={groups[0]} className="flex min-w-0 flex-col gap-5">
            {groups.map((g) => {
              const rows = rowsOf(g);
              return rows.length ? (
                <section key={g} aria-label={GROUPS[g]}>
                  <h3 className="pb-1 font-body text-[13px] font-bold leading-5 text-secondary">{GROUPS[g]}</h3>
                  <dl>
                    {rows.map((r) => (
                      <div key={r.label} className="flex min-h-9 items-center justify-between gap-3 border-t border-border py-1 text-sm leading-5">
                        <dt>{r.label}</dt>
                        <dd className="shrink-0">{r.key ? <KeyCap text={r.key} /> : <span className="text-secondary">{SHORTCUT_COPY.noKey}</span>}</dd>
                      </div>
                    ))}
                  </dl>
                </section>
              ) : null;
            })}
          </div>
        ))}
        {any ? null : <p className="text-sm leading-5 text-secondary md:col-span-3">{SHORTCUT_COPY.none}</p>}
      </div>
    </Dialog>
  );
}

function KeyCap({ text }: { text: string }) {
  return <kbd className="inline-block min-w-7 rounded-[6px] border border-border-strong bg-surface-sunken px-2 text-center font-body text-[13px] font-semibold leading-6">{text}</kbd>;
}
