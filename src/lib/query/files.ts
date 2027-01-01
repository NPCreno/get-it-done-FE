"use client";
import { useMemo } from "react";
import { useMutation, useQuery, useQueryClient, type QueryClient } from "@tanstack/react-query";
import { deleteTaskFile, getMyFiles, getTaskFiles } from "@/app/api/fileRequests";
import { restoreTrashItem } from "@/app/api/trashRequests";
import type { TaskFile, TaskFiles } from "@/app/contracts/files";
import { getActiveApiTransport } from "@/lib/apiTransport";
import { invalidateUnlessMutating } from "./invalidation";
import { qk } from "./keys";
import { TASK_DATA_KEY } from "./mutations";
import { useSessionUserId } from "./queries";
import { must, unwrap } from "./unwrap";

/** FEAT-31: the files on a task. */
export function useTaskFiles(taskId: string) {
  const userId = useSessionUserId() ?? "";
  return useQuery({
    queryKey: qk.files(userId, taskId),
    queryFn: async ({ signal }) => unwrap(await getTaskFiles(taskId, { signal })),
    enabled: !!userId && !!taskId && getActiveApiTransport() === null,
  });
}

/** Settings › Storage. */
export function useMyFiles() {
  const userId = useSessionUserId() ?? "";
  return useQuery({
    queryKey: qk.myFiles(userId),
    queryFn: async ({ signal }) => unwrap(await getMyFiles({ signal })),
    enabled: !!userId && getActiveApiTransport() === null,
  });
}

/** After a file came or went: the lists of files, the rows that show them, the trash and the timelines. */
export const refreshFiles = (qc: QueryClient, userId: string) => void invalidateUnlessMutating(qc, TASK_DATA_KEY, [qk.tasks(userId)]);

/** A new file, in its place before the next answer. */
export function putFile(qc: QueryClient, userId: string, taskId: string, file: TaskFile): void {
  qc.setQueryData<TaskFiles>(qk.files(userId, taskId), (d) =>
    d && !d.files.some((f) => f.id === file.id) ? { files: [...d.files, file], storage: { ...d.storage, used: d.storage.used + file.bytes } } : d
  );
}

/** Taking a file off a task (to the trash) and putting it back. */
export function useFileActions(taskId: string) {
  const qc = useQueryClient();
  const userId = useSessionUserId() ?? "";
  return useMemo(() => {
    const key = qk.files(userId, taskId);
    return {
      remove: async (id: string) => {
        await qc.cancelQueries({ queryKey: key });
        const before = qc.getQueryData<TaskFiles>(key);
        qc.setQueryData<TaskFiles>(key, (d) => d && { ...d, files: d.files.filter((f) => f.id !== id) });
        try {
          must(await deleteTaskFile(id));
        } catch (error) {
          qc.setQueryData(key, before);
          throw error;
        }
        refreshFiles(qc, userId);
      },
      restore: async (id: string) => {
        must(await restoreTrashItem(id));
        await qc.invalidateQueries({ queryKey: key });
        refreshFiles(qc, userId);
      },
    };
  }, [qc, taskId, userId]);
}

/** Settings › Storage: to the trash, and back. */
export function useTrashFile() {
  const qc = useQueryClient();
  const userId = useSessionUserId() ?? "";
  return useMutation({
    mutationFn: async ({ id, back = false }: { id: string; back?: boolean }) => must(back ? await restoreTrashItem(id) : await deleteTaskFile(id)),
    onSettled: () => qc.invalidateQueries({ queryKey: qk.tasks(userId) }),
  });
}
