import { useSyncExternalStore } from "react";

/** FEAT-31: what is asked of the files host from anywhere on a page (a row's menu, the table), without its code. */
export interface FilesTarget {
  taskId: string;
  title: string;
  project_id?: string | null;
  template_id?: string | null;
  openTask?: () => void;
}
export type FilesAsk = { n: number; kind: "list"; task: FilesTarget } | { n: number; kind: "add"; task: FilesTarget; files: File[] };

let ask: FilesAsk | null = null;
let count = 0;
let awake = false;
let jump: { taskId: string; id: string } | null = null;
const listeners = new Set<() => void>();
const set = (next: FilesAsk | null) => {
  ask = next;
  awake ||= next !== null;
  listeners.forEach((l) => l());
};
const subscribe = (cb: () => void) => {
  listeners.add(cb);
  return () => void listeners.delete(cb);
};

/** "4 files on this task". */
export const openFilesList = (task: FilesTarget) => set({ n: ++count, kind: "list", task });
/** Files for a task that isn't open. */
export const addFilesTo = (task: FilesTarget, files: File[]) => set({ n: ++count, kind: "add", task, files });
export const filesAskDone = () => set(null);
export const useFilesAsk = () =>
  useSyncExternalStore(
    subscribe,
    () => ask,
    () => null
  );

/** The page's part of it is loaded from the first file on. */
export function wakeFiles(): void {
  if (awake) return;
  awake = true;
  listeners.forEach((l) => l());
}
export const useFilesAwake = () =>
  useSyncExternalStore(
    subscribe,
    () => awake,
    () => false
  );

/** The task is about to open: show this file in it. */
export const jumpToFile = (taskId: string, id: string) => void (jump = { taskId, id });
export function takeJump(taskId: string): string | null {
  if (jump?.taskId !== taskId) return null;
  const { id } = jump;
  jump = null;
  return id;
}

/** The browser's own file picker. Resolves to nothing when it is closed without a choice. */
export function pickFiles(how: { accept: string; capture?: "environment" }): Promise<File[]> {
  return new Promise((resolve) => {
    const input = document.createElement("input");
    input.type = "file";
    input.accept = how.accept;
    input.multiple = !how.capture;
    if (how.capture) input.setAttribute("capture", how.capture);
    input.onchange = () => resolve([...(input.files ?? [])]);
    input.addEventListener("cancel", () => resolve([]));
    input.click();
  });
}
/** Only real files: a dragged folder has no type and can't be read. */
export const hasFiles = (t: DataTransfer | null) => t?.types.includes("Files") ?? false;
