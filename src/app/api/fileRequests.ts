import { z } from "zod";
import { apiClient } from "@/lib/apiClient";
import { MyFilesSchema, TaskFileSchema, TaskFilesSchema } from "../contracts/files";
import { myFilesPath, taskFilePath, taskFilesPath } from "./paths";

// FEAT-31 files on tasks. The bytes go through the website (`/api/files…`), the rest straight to the backend.

type Opts = { signal?: AbortSignal };

/** The files on a task, in the order they read, and how full my storage is. */
export const getTaskFiles = (taskId: string, opts?: Opts) =>
  apiClient(taskFilesPath(taskId), { schema: TaskFilesSchema, signal: opts?.signal, fallbackError: "Couldn't load the files" });

/** Everything I added, biggest first. */
export const getMyFiles = (opts?: Opts) => apiClient(myFilesPath(), { schema: MyFilesSchema, signal: opts?.signal, fallbackError: "Couldn't load your files" });

/** To the trash; its entry there has the file's id. */
export const deleteTaskFile = (id: string) => apiClient(taskFilePath(id), { method: "DELETE", expect: "none", fallbackError: "Couldn't remove the file" });

const StartSchema = z.discriminatedUnion("mode", [
  z.object({ mode: z.literal("blob"), pathname: z.string(), token: z.string() }),
  z.object({ mode: z.literal("local"), pathname: z.string() }),
]);

/** Where the browser may put this one file. */
export const startFile = (body: { task_id: string; name: string; bytes: number }, opts: Opts & { asUser: string }) =>
  apiClient("/api/files/start", { method: "POST", body, sameOrigin: true, schema: StartSchema, timeoutMs: 60_000, ...opts, fallbackError: "Couldn't start the upload" });

/** Puts a stored file on its task, after the website looked at it. Sent again, it is the same file. */
export const addTaskFile = (body: { id: string; task_id: string; name: string; url: string; in_comment: boolean }, opts: Opts & { asUser: string }) =>
  apiClient("/api/files", { method: "POST", body, sameOrigin: true, schema: TaskFileSchema, timeoutMs: 90_000, ...opts, fallbackError: "Couldn't add the file" });
