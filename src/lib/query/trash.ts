"use client";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { deleteTrashItem, restoreTrashItem } from "@/app/api/trashRequests";
import { getActiveApiTransport } from "@/lib/apiTransport";
import { dataMutationOptions, PROJECT_DATA_KEY } from "./mutations";
import { useSessionUserId } from "./queries";
import { trashSpec } from "./specs";

/** FEAT-21: my trash. `/demo` (a fake transport) asks nothing. */
export function useTrash() {
  const id = useSessionUserId();
  return useQuery({ ...trashSpec(id ?? ""), enabled: !!id && getActiveApiTransport() === null });
}

/**
 * FEAT-21: restore (also the Undo of a delete toast) and delete for good. Both refresh what a project delete
 * refreshes (projects, tasks with the trash, analytics), since a restore can bring a whole project back.
 */
export function useRestoreTrash() {
  const qc = useQueryClient();
  const userId = useSessionUserId() ?? "";
  return useMutation(dataMutationOptions(qc, userId, PROJECT_DATA_KEY, "project-deleted", restoreTrashItem));
}

export function useDeleteTrashForever() {
  const qc = useQueryClient();
  const userId = useSessionUserId() ?? "";
  return useMutation(dataMutationOptions(qc, userId, PROJECT_DATA_KEY, "project-deleted", deleteTrashItem));
}
