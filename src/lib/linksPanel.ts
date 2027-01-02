import { useSyncExternalStore } from "react";
import type { LinkedTask, LinkSummary } from "@/app/contracts/linkRows";
import type { LinkSide } from "./links";

/** FEAT-32: what is asked of the links host from anywhere on a page, without its code (see filesPanel.ts). */
export interface LinkTask {
  task_id: string;
  title: string;
  project_id?: string | null;
  links?: LinkSummary | null;
}
export type LinksAsk =
  | { n: number; kind: "pick"; tasks: readonly LinkTask[]; side: LinkSide }
  | { n: number; kind: "list"; task: LinkTask }
  | { n: number; kind: "done"; waits: readonly LinkedTask[]; go: () => void };
/** Done at once, with a toast and Undo. */
export type LinksJob = { kind: "add"; links: { before: string; after: string }[]; said: string } | { kind: "remove"; ids: string[]; said: string };

let ask: LinksAsk | null = null;
let count = 0;
let awake = false;
let jobs: LinksJob[] = [];
let waiting = 0;
const listeners = new Set<() => void>();
const tell = () => {
  awake = true;
  listeners.forEach((l) => l());
};
const subscribe = (cb: () => void) => {
  listeners.add(cb);
  return () => void listeners.delete(cb);
};
const open = (next: LinksAsk) => {
  ask = next;
  tell();
};

export const openLinkPicker = (tasks: readonly LinkTask[], side: LinkSide) => open({ n: ++count, kind: "pick", tasks, side });
/** Everything a task comes after and before. */
export const openLinkList = (task: LinkTask) => open({ n: ++count, kind: "list", task });
/** "Mark this done anyway?" */
export const askDoneAnyway = (waits: readonly LinkedTask[], go: () => void) => open({ n: ++count, kind: "done", waits, go });
export const linksAskDone = () => {
  ask = null;
  tell();
};
export function runLinksJob(job: LinksJob): void {
  jobs = [...jobs, job];
  waiting++;
  tell();
}
export function takeLinksJobs(): LinksJob[] {
  const all = jobs;
  jobs = [];
  return all;
}

export const useLinksAsk = () =>
  useSyncExternalStore(
    subscribe,
    () => ask,
    () => null
  );
/** Changes with every new job. */
export const useLinksJobs = () =>
  useSyncExternalStore(
    subscribe,
    () => waiting,
    () => 0
  );
export const useLinksAwake = () =>
  useSyncExternalStore(
    subscribe,
    () => awake,
    () => false
  );
