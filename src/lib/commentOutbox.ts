import type { CommentScope } from "@/app/contracts/enums";
import type { CommentFile } from "@/app/contracts/files";

/**
 * FEAT-29: comments on their way to the server, and the ones that didn't get there. They stay on this device until
 * they are sent, edited or dropped, and are signed-in data (`logOut` removes them).
 */
export interface UnsentComment {
  /** Also the comment's id, so sending again can't post twice. */
  id: string;
  taskId: string;
  body: string;
  mentions: string[];
  scope?: CommentScope;
  /** FEAT-31: stored already, waiting for this comment. */
  files?: CommentFile[];
  created_at: string;
  state: "sending" | "failed";
  /** It was sent again by itself once, when the connection came back. */
  retried?: boolean;
}

const key = (userId: string) => `gid:comments:unsent:${userId}`;
const draftKey = (userId: string, taskId: string) => `gid:comments:draft:${userId}:${taskId}`;
const MAX = 50;

type Store = Pick<Storage, "getItem" | "setItem" | "removeItem">;
const store = (): Store | null => {
  try {
    return window.localStorage;
  } catch {
    return null;
  }
};

const isUnsent = (v: unknown): v is UnsentComment => {
  const c = v as Partial<UnsentComment> | null;
  return (
    !!c && typeof c.id === "string" && typeof c.taskId === "string" && typeof c.body === "string" && typeof c.created_at === "string" && Array.isArray(c.mentions)
  );
};

/** What was left from before: nothing is on its way any more. Pure. */
export function readUnsent(raw: string | null): UnsentComment[] {
  try {
    const list: unknown = JSON.parse(raw ?? "[]");
    return Array.isArray(list) ? list.filter(isUnsent).map((c) => ({ ...c, state: "failed" as const })) : [];
  } catch {
    return [];
  }
}

let owner: string | null = null;
let items: readonly UnsentComment[] = [];
const NONE: readonly UnsentComment[] = [];
const listeners = new Set<() => void>();

function load(userId: string): void {
  if (owner === userId) return;
  owner = userId;
  items = readUnsent(store()?.getItem(key(userId)) ?? null);
}

function write(userId: string, next: readonly UnsentComment[]): void {
  items = next.slice(-MAX);
  try {
    if (items.length) store()?.setItem(key(userId), JSON.stringify(items));
    else store()?.removeItem(key(userId));
  } catch {
    /* private mode or full: they stay in memory */
  }
  listeners.forEach((l) => l());
}

export const outbox = {
  subscribe: (cb: () => void) => {
    listeners.add(cb);
    return () => {
      listeners.delete(cb);
    };
  },
  all: (userId: string): readonly UnsentComment[] => {
    if (!userId) return NONE;
    load(userId);
    return items;
  },
  put: (userId: string, c: UnsentComment) => {
    load(userId);
    write(userId, items.some((x) => x.id === c.id) ? items.map((x) => (x.id === c.id ? c : x)) : [...items, c]);
  },
  drop: (userId: string, id: string) => {
    load(userId);
    write(
      userId,
      items.filter((x) => x.id !== id)
    );
  },
};

export function readDraft(userId: string, taskId: string): string {
  return store()?.getItem(draftKey(userId, taskId)) ?? "";
}

export function writeDraft(userId: string, taskId: string, text: string): void {
  try {
    if (text.trim()) store()?.setItem(draftKey(userId, taskId), text);
    else store()?.removeItem(draftKey(userId, taskId));
  } catch {
    /* kept in the box only */
  }
}
