"use client";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { QueryClient, UseMutationOptions } from "@tanstack/react-query";
import { createRecoveryCodes } from "@/app/api/userRequests";
import type { CreateRecoveryCodesRequest } from "@/app/contracts/requests";
import type { CreatedRecoveryCodes } from "@/app/contracts/responses";
import { getActiveApiTransport } from "@/lib/apiTransport";
import { gatedInvalidate, invalidationsFor } from "./invalidation";
import { useSessionUserId } from "./queries";
import { recoveryCodesSpec } from "./specs";
import { must, type ApiError } from "./unwrap";

/**
 * FEAT-12 recovery codes.
 *
 * The secret rule (like FEAT-07's tokens): the codes exist only in the create response. They are never written to
 * a query (the count is refetched instead, and its schema has no `codes`), the create mutation has `gcTime: 0` so
 * the mutation cache forgets them as soon as nothing observes it, and the dialog resets the mutation once it has
 * the codes in its own state. Nothing here logs, and nothing here touches storage.
 */
export const RECOVERY_CODES_KEY = ["recoveryCodes"] as const;

/** `/demo` installs a fake transport: there the card shows "Not set up" and asks nothing (0 BE calls). */
export function recoveryCodesDemo(): boolean {
  return getActiveApiTransport() !== null;
}

export function useRecoveryCodes() {
  const id = useSessionUserId();
  return useQuery({ ...recoveryCodesSpec(id ?? ""), enabled: !!id && !recoveryCodesDemo(), staleTime: 60_000 });
}

/** Returns the codes to the caller only. Writes nothing to the cache; success refetches the count. */
export function createRecoveryCodesOptions(
  qc: QueryClient,
  userId: string
): UseMutationOptions<CreatedRecoveryCodes, ApiError, CreateRecoveryCodesRequest> {
  return {
    mutationKey: RECOVERY_CODES_KEY,
    // The mutation cache would otherwise keep the response (the codes) for the default 5 minutes.
    gcTime: 0,
    mutationFn: async (body) => must(await createRecoveryCodes(body)).data,
    onSettled: () => gatedInvalidate(qc, RECOVERY_CODES_KEY, invalidationsFor("recovery-codes", userId)),
  };
}

export function useCreateRecoveryCodes() {
  const qc = useQueryClient();
  const userId = useSessionUserId() ?? "";
  return useMutation(createRecoveryCodesOptions(qc, userId));
}
