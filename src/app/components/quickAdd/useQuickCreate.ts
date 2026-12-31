"use client";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useCallback } from "react";
import { createTaskApi } from "@/app/api/taskRequests";
import type { CreateTaskDraft } from "@/app/contracts/mappers";
import type { ApiResult } from "@/lib/apiClient";
import { TASK_DATA_KEY, dataMutationOptions } from "@/lib/query/mutations";
import { useSessionUserId } from "@/lib/query/queries";

/** The id in a create answer (`data.task_id`, `data.project_id`); the BE's shape has no schema on the FE. */
export function idIn(data: unknown, key: "task_id" | "project_id"): string | null {
  const id = (data as Record<string, unknown> | null | undefined)?.[key];
  return typeof id === "string" && id ? id : null;
}

interface Vars {
  draft: CreateTaskDraft;
  answered: (r: ApiResult<unknown>) => void;
}

/**
 * Adds a task and answers as soon as the server has: the lists' refresh carries on behind it (`mutateAsync` would
 * wait for that too), so the box is free for the next task at once.
 */
export function useQuickCreate() {
  const qc = useQueryClient();
  const userId = useSessionUserId() ?? "";
  const { mutate } = useMutation({
    ...dataMutationOptions(qc, userId, TASK_DATA_KEY, "task", async (v: Vars) => {
      const r = await createTaskApi(v.draft);
      v.answered(r);
      return r;
    }),
    // Offline is handled by the caller; never park a task in memory.
    networkMode: "always",
  });
  return useCallback((draft: CreateTaskDraft) => new Promise<ApiResult<unknown>>((answered) => mutate({ draft, answered })), [mutate]);
}
