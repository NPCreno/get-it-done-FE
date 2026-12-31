"use client";
import { useCallback, useMemo, useState } from "react";
import { useTags } from "@/lib/query/tags";
import { tagKey } from "@/lib/tags";
import {
  PART_NAME,
  applyProject,
  parseQuickAdd,
  partWords,
  shiftSpans,
  type PartKind,
  type QuickProject,
  type Span,
} from "@/lib/quickAdd";

export interface SmartState {
  text: string;
  /** Words given back to the title, with what they had been read as. */
  kept: (Span & { kind?: PartKind })[];
  /** The last thing given back: its "kept as text" line shows. */
  lastKept: PartKind | null;
  /** Today's default date was removed. */
  noDate: boolean;
  pickedProjectId: string | null;
  /** FEAT-26: tags made in the full form: + reads their whole name too. */
  madeTags: string[];
}

export const EMPTY_SMART: SmartState = { text: "", kept: [], lastKept: null, noDate: false, pickedProjectId: null, madeTags: [] };

/** FEAT-24: a line of text and what it means. Used by the pop-up, the board columns and the project's add form. */
export function useSmartText({ projects, defaultToday = false }: { projects?: readonly QuickProject[]; defaultToday?: boolean } = {}) {
  const [state, setState] = useState<SmartState>(EMPTY_SMART);
  const [said, setSaid] = useState("");
  const { text, kept, lastKept, noDate, pickedProjectId, madeTags } = state;
  const { known, tags: mine } = useTags();
  const tags = useMemo(
    () => (known ? [...mine, ...madeTags.filter((n) => !mine.some((t) => tagKey(t.name) === tagKey(n))).map((name) => ({ name, isNew: true }))] : undefined),
    [known, mine, madeTags]
  );

  // Read on every change of the line; `now` is taken with it, so "5pm" is right however long the box was open.
  const { parsed, now } = useMemo(() => {
    const now = new Date();
    return { now, parsed: parseQuickAdd(text, { now, projects, tags, pickedProjectId, kept, defaultToday: defaultToday && !noDate }) };
  }, [text, projects, tags, pickedProjectId, kept, defaultToday, noDate]);

  const setText = useCallback((next: string) => {
    setSaid("");
    setState((s) => (next.trim() ? { ...s, text: next, kept: shiftSpans(s.text, next, s.kept) } : { ...EMPTY_SMART, text: next }));
  }, []);

  /** Gives a part's words back to the title (a date nobody typed is just removed). */
  const undo = (kind: PartKind, tag?: string) => {
    const parts = parsed.parts.filter((p) => p.kind === kind && (kind !== "tag" || tagKey(p.tag ?? "") === tagKey(tag ?? "")));
    if (!parts.length) {
      if (kind === "date") {
        setState((s) => ({ ...s, noDate: true }));
        setSaid("Date removed.");
      }
      return;
    }
    setSaid(`${PART_NAME[kind]} removed, ${partWords(text, parts, kind)} is back in the title.`);
    setState((s) => ({ ...s, kept: [...s.kept, ...parts], lastKept: kind }));
  };

  /** "Read it as a date". */
  const reread = () => {
    setSaid("");
    setState((s) => ({ ...s, kept: s.kept.filter((k) => k.kind !== s.lastKept), lastKept: null }));
  };

  const pickProject = (query: Span, project: QuickProject): number => {
    const next = applyProject(text, query, project.title);
    setState((s) => ({ ...s, text: next.text, kept: shiftSpans(s.text, next.text, s.kept), pickedProjectId: project.project_id }));
    return next.caret;
  };

  const pickTag = (query: Span, name: string): number => {
    const next = applyProject(text, query, name, "+");
    setState((s) => ({ ...s, text: next.text, kept: shiftSpans(s.text, next.text, s.kept) }));
    return next.caret;
  };

  const keptWords = lastKept ? partWords(text, kept, lastKept) : "";
  return {
    state,
    text,
    parsed,
    now,
    /** Said by the live region after an undo, until typing goes on. */
    said,
    /** "“Friday” kept as text" */
    keptLine: lastKept && keptWords ? { words: keptWords, kind: lastKept } : null,
    setText,
    replace: setState,
    undo,
    reread,
    pickProject,
    pickTag,
    /** My tags, for the preview's colors and the suggestions; empty where + means nothing. */
    tags: known ? mine : [],
    tagsKnown: known,
    clear: useCallback(() => {
      setSaid("");
      setState(EMPTY_SMART);
    }, []),
  };
}

export type SmartText = ReturnType<typeof useSmartText>;
