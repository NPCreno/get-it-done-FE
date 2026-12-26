"use client";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { resendEmailVerification } from "@/app/api/userRequests";
import { getActiveApiTransport } from "@/lib/apiTransport";
import { qk } from "./keys";
import { useSessionUserId } from "./queries";
import { emailVerificationSpec } from "./specs";
import { must } from "./unwrap";

/**
 * FEAT-13: whether the signed-in account confirmed its email. Never retried: a backend without the route
 * (404) or a failed read just hides the banner. `/demo` (a fake transport) asks nothing.
 */
export function useEmailVerification() {
  const id = useSessionUserId();
  return useQuery({
    ...emailVerificationSpec(id ?? ""),
    enabled: !!id && getActiveApiTransport() === null,
    staleTime: 5 * 60_000,
    retry: false,
  });
}

/** Resend: resolves with the BE's sentence. An "already confirmed" answer refetches the status (hides the banner). */
export function useResendEmailVerification() {
  const qc = useQueryClient();
  const id = useSessionUserId() ?? "";
  return useMutation({
    mutationFn: async () => {
      const res = must(await resendEmailVerification());
      return { message: res.message ?? "", alreadyVerified: res.data.alreadyVerified };
    },
    onSuccess: ({ alreadyVerified }) => {
      if (alreadyVerified) void qc.invalidateQueries({ queryKey: qk.emailVerification(id) });
    },
  });
}
