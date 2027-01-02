"use client";
import { useMutation, useQueryClient, type QueryClient, type UseMutationOptions } from "@tanstack/react-query";
import { updatePreferences } from "@/app/api/userRequests";
import type { NotificationPreferences } from "@/app/contracts/responses";
import type { Shortcuts } from "@/app/contracts/shortcuts";
import { gatedInvalidate, invalidationsFor } from "./invalidation";
import { qk } from "./keys";
import { PREFERENCES_DATA_KEY } from "./preferences";
import { useSessionUserId } from "./queries";
import { must, type ApiError } from "./unwrap";

/** FEAT-34: my keys, optimistic and saved whole. A failure puts the old ones back unless they were changed again since. */
export function setShortcutsOptions(qc: QueryClient, userId: string): UseMutationOptions<NotificationPreferences, ApiError, Shortcuts, { previous: Shortcuts | null | undefined }> {
  const write = (value: Shortcuts | null) => qc.setQueryData<NotificationPreferences>(qk.preferences(userId), (d) => (d ? { ...d, shortcuts: value } : d));
  const read = () => qc.getQueryData<NotificationPreferences>(qk.preferences(userId))?.shortcuts;
  return {
    mutationKey: PREFERENCES_DATA_KEY,
    scope: { id: "preferences" },
    mutationFn: async (shortcuts) => must(await updatePreferences({ shortcuts })).data,
    onMutate: async (shortcuts) => {
      await qc.cancelQueries({ queryKey: qk.preferences(userId) });
      const previous = read();
      write(shortcuts);
      return { previous };
    },
    onError: (_e, shortcuts, ctx) => {
      if (ctx?.previous !== undefined && JSON.stringify(read()) === JSON.stringify(shortcuts)) write(ctx.previous);
    },
    onSettled: () => gatedInvalidate(qc, PREFERENCES_DATA_KEY, invalidationsFor("preferences", userId)),
  };
}

export function useSetShortcuts() {
  const qc = useQueryClient();
  const userId = useSessionUserId() ?? "";
  return useMutation(setShortcutsOptions(qc, userId));
}
