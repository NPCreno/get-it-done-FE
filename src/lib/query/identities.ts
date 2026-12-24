"use client";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { removeIdentity } from "@/app/api/socialRequests";
import { getActiveApiTransport } from "@/lib/apiTransport";
import type { SocialProvider } from "@/lib/socialSignIn";
import { qk } from "./keys";
import { useSessionUserId } from "./queries";
import { identitiesSpec } from "./specs";
import { unwrap } from "./unwrap";

/** FEAT-04d: the account's connected sign-ins. `/demo` (a fake transport) asks nothing. */
export function useIdentities() {
  const id = useSessionUserId();
  return useQuery({
    ...identitiesSpec(id ?? ""),
    enabled: !!id && getActiveApiTransport() === null,
    staleTime: 60_000,
    retry: false,
  });
}

/** Disconnect: the answer is the new list, written straight into the cache. */
export function useRemoveIdentity() {
  const qc = useQueryClient();
  const id = useSessionUserId() ?? "";
  return useMutation({
    mutationFn: async (provider: SocialProvider) => unwrap(await removeIdentity(provider)),
    onSuccess: (list) => qc.setQueryData(qk.identities(id), list),
  });
}
