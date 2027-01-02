import { apiClient } from "@/lib/apiClient";
import { AddedLinksSchema, AddLinksRequestSchema, LinkChoicesRequestSchema, LinkChoicesSchema, LinkIdsRequestSchema, LinkIdsSchema, type LinkPair } from "../contracts/links";
import { taskLinkChoicesPath, taskLinksPath, taskLinksRemovePath, taskLinksRestorePath } from "./paths";

/** FEAT-32: all of them or none; answers the new ones only. */
export const addTaskLinks = (links: LinkPair[]) =>
  apiClient(taskLinksPath(), { method: "POST", body: { links }, requestSchema: AddLinksRequestSchema, schema: AddedLinksSchema, fallbackError: "Failed to link the tasks" });

const change = (path: string, fallbackError: string) => (ids: string[]) =>
  apiClient(path, { method: "POST", body: { ids }, requestSchema: LinkIdsRequestSchema, schema: LinkIdsSchema, fallbackError });

export const removeTaskLinks = change(taskLinksRemovePath(), "Failed to remove the link");
/** Undo of a remove. */
export const restoreTaskLinks = change(taskLinksRestorePath(), "Failed to bring the link back");

export const getLinkChoices = (tasks: string[], q: string, opts?: { signal?: AbortSignal }) =>
  apiClient(taskLinkChoicesPath(), {
    method: "POST",
    body: { tasks, q },
    requestSchema: LinkChoicesRequestSchema,
    schema: LinkChoicesSchema,
    signal: opts?.signal,
    fallbackError: "Failed to load tasks",
  });
