"use client";
import { useCallback, useEffect, useImperativeHandle, useLayoutEffect, useRef, useState, type Ref } from "react";
import type { ToastController } from "@/hooks/toastController";
import { readDraft, writeDraft } from "@/lib/descriptionDraft";
import type { SaveDescription, SubtaskDraft, SubtasksMade } from "@/lib/query/description";
import { useSessionUserId } from "@/lib/query/queries";
import { findCheck, parseRich, setCheck, textOf, withoutLines } from "@/lib/richText";

const DRAFT_EVERY_MS = 2_000;
/** A subtask's title. */
const TITLE_MIN = 2;
const TITLE_MAX = 100;

export const DESCRIPTION_COPY = {
  failed: "Couldn't save the description",
  draftKept: "Your text is kept on this device. Open it again to go on.",
  changed: "The description changed in the meantime, so nothing was undone.",
  tickGone: "That line was changed or removed, so it wasn't ticked.",
} as const;

/** How an edit ended: it is saved, someone else's text is in the way, or it couldn't be sent. */
type Ended = "saved" | "conflict" | "failed";

export interface DescriptionHandle {
  /** Saves what is being written. False when it can't be left: someone else's text is in the way. */
  flush: () => Promise<boolean>;
  edit: () => void;
  /** Changes the saved text while nobody writes it. False when that couldn't be saved. */
  rewrite: (next: (text: string) => string) => Promise<boolean>;
}

export interface DescriptionSource {
  /** What a draft is kept under ("task:ID"). */
  id: string;
  save: SaveDescription;
  subtasks?: { add: (items: readonly SubtaskDraft[]) => Promise<SubtasksMade>; remove: (ids: readonly string[]) => Promise<void> };
  toast: ToastController | null;
}

export interface Editing {
  text: string;
  base: string;
  caret: { line: number; offset: number } | null;
  /** A new editor for each edit. */
  key: number;
}

/**
 * FEAT-30: a description's reading and editing. With a `source` it saves on its own: over the text the edit started
 * from and no other, one save at a time, a draft on this device meanwhile. Without one (a form that saves as a whole)
 * it writes every change to `onChange`.
 */
export function useDescription({
  text,
  source,
  onChange,
  ref,
  attach,
}: {
  text: string;
  source: DescriptionSource | null;
  /** FEAT-31: what the edit starts with instead; left like that, nothing is saved. */
  attach?: (text: string) => string;
  onChange?: (text: string) => void;
  ref?: Ref<DescriptionHandle>;
}) {
  const userId = useSessionUserId() ?? "";
  const [shown, setShown] = useState(text);
  const [editing, setEditing] = useState<Editing | null>(null);
  const [drafted, setDrafted] = useState(false);
  const [conflict, setConflict] = useState<{ theirs: string; by: string; mine: string } | null>(null);
  const [failed, setFailed] = useState(false);
  const [draft, setDraft] = useState(() => {
    const d = source ? readDraft(userId, source.id) : null;
    return d && d.text !== text ? d : null;
  });
  /** What the server has, as far as we know. */
  const server = useRef(text);
  const now = useRef<{ text: string; base: string; from?: string } | null>(null);
  const queue = useRef<Promise<unknown>>(Promise.resolve());
  const waiting = useRef(0);
  const leaving = useRef<Promise<Ended> | null>(null);
  const keys = useRef(0);
  const live = useRef({ source, onChange, shown, editing, conflict, attach });
  useLayoutEffect(() => {
    live.current = { source, onChange, shown, editing, conflict, attach };
  });

  // The text changed elsewhere. While editing it is left to the save to find out.
  useEffect(() => {
    if (waiting.current) return;
    server.current = text;
    if (!now.current) setShown(text);
  }, [text]);

  /** One at a time: each starts from what the one before it left. */
  const inLine = useCallback(<T,>(work: () => Promise<T>): Promise<T> => {
    waiting.current++;
    const run = queue.current.then(work).finally(() => {
      waiting.current--;
    });
    queue.current = run.catch(() => undefined);
    return run;
  }, []);

  /** Changes the saved text: `next` is given the newest one, and may say there is nothing to do (null). */
  const change = useCallback(
    (next: (saved: string) => string | null): Promise<"saved" | "nothing" | "failed"> =>
      inLine(async () => {
        const { source: s } = live.current;
        if (!s) return "nothing";
        // Twice: the second time over what the first found there.
        for (let i = 0; i < 2; i++) {
          const base = server.current;
          const want = next(base);
          if (want === null) return "nothing";
          const answer = await s.save({ description: want || null, base: base || null }).catch(() => null);
          if (!answer) return "failed";
          server.current = answer.description;
          if (answer.saved) return "saved";
        }
        return "failed";
      }).then((r) => {
        if (!waiting.current && !now.current) setShown(server.current);
        return r;
      }),
    [inLine]
  );

  const start = useCallback((from: { text: string; base: string; from?: string }, caret: Editing["caret"] = null) => {
    now.current = { ...from };
    setDrafted(false);
    setFailed(false);
    setDraft(null);
    setEditing({ ...from, caret, key: ++keys.current });
  }, []);

  const edit = useCallback(
    (caret: Editing["caret"] = null) => {
      const { editing: on, shown: t, attach: withFiles } = live.current;
      if (on || now.current) return;
      const from = withFiles?.(t) ?? t;
      start({ text: from, base: t, from }, caret);
    },
    [start]
  );

  const type = useCallback((t: string) => {
    if (!now.current) return;
    now.current.text = t;
    if (!live.current.source) live.current.onChange?.(t);
  }, []);

  const stop = useCallback(
    (then: string) => {
      const { source: s } = live.current;
      if (s) writeDraft(userId, s.id, null);
      now.current = null;
      setEditing(null);
      setConflict(null);
      setFailed(false);
      setShown(then);
    },
    [userId]
  );

  /** Back to the editor with the text that wasn't saved. */
  const reopen = useCallback(
    (mine: string, base: string) => {
      const { source: s } = live.current;
      if (s) writeDraft(userId, s.id, { text: mine, base });
      now.current = { text: mine, base };
      setShown(mine);
      setEditing({ text: mine, base, caret: null, key: ++keys.current });
    },
    [userId]
  );

  const undoTo = useCallback(
    async (before: string, after: string) => {
      const r = await change((saved) => (saved === after ? before : null));
      const { toast } = live.current.source ?? {};
      if (r === "failed") toast?.error(DESCRIPTION_COPY.failed);
      else if (r === "nothing") toast?.show({ title: DESCRIPTION_COPY.changed, tone: "warning" });
    },
    [change]
  );

  /** Ends the edit with `mine` as the text. */
  const finish = useCallback(
    (mine?: string): Promise<Ended> => {
      const at = now.current;
      if (leaving.current) return leaving.current;
      if (!at) return queue.current.then(() => "saved");
      const { source: s, conflict: open } = live.current;
      // Their text and mine are on the screen: only a choice ends it.
      if (open && mine === undefined) return Promise.resolve("conflict");
      const words = mine ?? at.text;
      const { base } = at;
      if (!s || words === base || words === at.from) {
        stop(words === at.from ? base : words);
        return Promise.resolve("saved");
      }
      writeDraft(userId, s.id, { text: words, base });
      // Read it at once; the save goes on behind it.
      setEditing(null);
      setConflict(null);
      setFailed(false);
      setShown(words);
      const run = inLine(async (): Promise<Ended> => {
        const answer = await s.save({ description: words || null, base: base || null }).catch(() => null);
        if (!answer) {
          reopen(words, base);
          setFailed(true);
          return "failed";
        }
        server.current = answer.description;
        if (!answer.saved) {
          reopen(words, base);
          setConflict({ theirs: answer.description, by: answer.by ?? "Someone", mine: words });
          return "conflict";
        }
        stop(answer.description);
        return "saved";
      }).finally(() => {
        leaving.current = null;
      });
      leaving.current = run;
      return run;
    },
    [inLine, reopen, stop, userId]
  );

  /** Done, Esc, a click elsewhere: saved, with a way back. */
  const done = useCallback(async () => {
    const at = now.current;
    const before = at?.base ?? "";
    const after = at?.text ?? "";
    const { source: s } = live.current;
    if (at?.from === after) return void finish();
    if (!at || (await finish()) !== "saved" || !s || before === after) return;
    s.toast?.success("Description saved", undefined, { label: "Undo", onAction: () => void undoTo(before, after) });
  }, [finish, undoTo]);

  const check = useCallback(
    async (line: number, checked: boolean) => {
      const { shown: t, source: s, onChange: write } = live.current;
      const next = setCheck(t, line, checked);
      if (next === null) return;
      setShown(next);
      live.current.shown = next;
      if (!s) return write?.(next);
      const r = await change((saved) => {
        if (saved === t) return next;
        const at = findCheck(saved, t, line);
        return at === null ? null : setCheck(saved, at, checked);
      });
      if (r === "nothing") s.toast?.show({ title: DESCRIPTION_COPY.tickGone, tone: "warning" });
      else if (r === "failed") s.toast?.error("Couldn't save the tick", "Please try again.");
    },
    [change]
  );

  /** Checklist lines become subtasks and leave the text. Lines too short or long for a title stay. */
  const toSubtasks = useCallback(
    async (from: string, lines: readonly number[]) => {
      const { source: s } = live.current;
      if (!s?.subtasks) return;
      const { add, remove } = s.subtasks;
      const picked = parseRich(from).flatMap((b) => (b.type === "li" && lines.includes(b.line!) ? [{ line: b.line!, title: textOf(b.runs).trim(), done: b.checked }] : []));
      const fit = picked.filter((p) => p.title.length >= TITLE_MIN && p.title.length <= TITLE_MAX);
      const stay = picked.length - fit.length;
      if (!fit.length) {
        s.toast?.show({ title: `A subtask's title is ${TITLE_MIN} to ${TITLE_MAX} characters, so nothing was moved.`, tone: "warning" });
        return;
      }
      const made = await add(fit).catch(() => null);
      if (!made?.ids.length) {
        s.toast?.error("Couldn't add the subtasks", "Please try again.");
        return;
      }
      const moved = fit.slice(0, made.ids.length);
      const after = withoutLines(from, moved.map((p) => p.line));
      const saved = now.current ? (await finish(after)) === "saved" : (await change((t) => (t === from ? after : dropLines(t, moved)))) === "saved";
      if (!saved) {
        // The lines are still in the text, so the subtasks would be there twice.
        await remove(made.ids).catch(() => undefined);
        if (!now.current) s.toast?.error(DESCRIPTION_COPY.failed);
        return;
      }
      const left = made.failed || stay ? `${picked.length - moved.length} stayed in the text.` : undefined;
      s.toast?.success(`${moved.length} ${moved.length === 1 ? "subtask" : "subtasks"} added · ${made.done} / ${made.total}`, left, {
        label: "Undo",
        onAction: () => void Promise.all([remove(made.ids).catch(() => s.toast?.error("Couldn't take the subtasks back")), undoTo(from, after)]),
      });
    },
    [change, finish, undoTo]
  );

  const keepMine = useCallback(async () => {
    const c = live.current.conflict;
    if (!c || !now.current) return;
    now.current.base = c.theirs;
    const mine = now.current.text;
    if ((await finish(mine)) === "saved") live.current.source?.toast?.success("Your version is saved", undefined, { label: "Undo", onAction: () => void undoTo(c.theirs, mine) });
  }, [finish, undoTo]);

  const takeTheirs = useCallback(() => {
    const c = live.current.conflict;
    if (!c || !now.current) return;
    const mine = now.current.text;
    stop(c.theirs);
    live.current.source?.toast?.success(`Using ${whose(c.by)} version`, undefined, { label: "Undo", onAction: () => void undoTo(mine, c.theirs) });
  }, [stop, undoTo]);

  // The draft, every 2 s and as the page goes.
  const id = source?.id;
  const on = editing !== null;
  useEffect(() => {
    if (!on || !id) return;
    let last = now.current?.text;
    const keep = () => {
      const at = now.current;
      if (!at || at.text === last) return;
      last = at.text;
      setDrafted(writeDraft(userId, id, at));
    };
    const t = setInterval(keep, DRAFT_EVERY_MS);
    window.addEventListener("pagehide", keep);
    return () => {
      clearInterval(t);
      window.removeEventListener("pagehide", keep);
      keep();
    };
  }, [on, id, userId]);

  useImperativeHandle(
    ref,
    () => ({
      flush: async () => {
        const end = await finish();
        if (end === "failed") live.current.source?.toast?.error(DESCRIPTION_COPY.failed, DESCRIPTION_COPY.draftKept);
        return end !== "conflict";
      },
      edit: () => edit(),
      rewrite: async (next) => {
        if (now.current) return false;
        const r = await change((saved) => {
          const t = next(saved);
          return t === saved ? null : t;
        });
        return r !== "failed";
      },
    }),
    [finish, edit, change]
  );

  return {
    /** The text as it reads now. */
    shown,
    editing,
    drafted,
    conflict,
    failed,
    draft,
    /** What is written now, for Compare. */
    written: () => now.current?.text ?? shown,
    edit,
    type,
    done,
    check,
    toSubtasks,
    keepMine,
    takeTheirs,
    restoreDraft: () => draft && start(draft),
    dropDraft: () => {
      if (source) writeDraft(userId, source.id, null);
      setDraft(null);
    },
  };
}

/** The same checklist lines in a text that changed meanwhile, without them. */
function dropLines(text: string, gone: readonly { title: string }[]): string {
  const titles = gone.map((g) => g.title);
  const lines = parseRich(text).flatMap((b) => {
    if (b.type !== "li" || b.kind !== "check") return [];
    const i = titles.indexOf(textOf(b.runs).trim());
    if (i < 0) return [];
    titles.splice(i, 1);
    return [b.line!];
  });
  return withoutLines(text, lines);
}

export const whose = (name: string) => (name === "Someone" ? "their" : `${name}'s`);
