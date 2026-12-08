"use client";
import { useEffect } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { QueryClient, UseMutationOptions } from "@tanstack/react-query";
import { changePassword, deleteAccount, getPreferences, updatePreferences } from "@/app/api/userRequests";
import type { NotificationPreferences } from "@/app/contracts/responses";
import type { ChangePasswordRequest, DeleteAccountRequest } from "@/app/contracts/requests";
import { getActiveApiTransport } from "@/lib/apiTransport";
import { browserTimeZone } from "@/lib/whenLabel";
import { gatedInvalidate, invalidationsFor } from "./invalidation";
import { qk } from "./keys";
import { dataMutationOptions } from "./mutations";
import { useSessionUserId } from "./queries";
import { must, type ApiError } from "./unwrap";

/** R4 (RB-2): every write to `/users/me/*` shares this key, so only the last of a burst refetches. */
export const PREFERENCES_DATA_KEY = ["preferencesData"] as const;

export const preferencesSpec = (id: string) => ({
  queryKey: qk.preferences(id),
  queryFn: async ({ signal }: { signal: AbortSignal }) => must(await getPreferences({ signal })).data,
});

export function usePreferences(opts: { enabled?: boolean } = {}) {
  const id = useSessionUserId();
  return useQuery({ ...preferencesSpec(id ?? ""), enabled: !!id && (opts.enabled ?? true), staleTime: 60_000 });
}

/** The three in-app switches Settings shows (the weekly recap is stored only, and hidden). */
export const PREFERENCE_SWITCHES = ["notifyTaskReminders", "notifyFocusFinished", "notifyDailySummary"] as const;
export type PreferenceSwitch = (typeof PREFERENCE_SWITCHES)[number];

export interface SetPreferenceVars {
  key: PreferenceSwitch;
  value: boolean;
}

/** Writes one switch into the cached preferences (a no-op while they are not cached). */
export function writeSwitch(
  data: NotificationPreferences | undefined,
  key: PreferenceSwitch,
  value: boolean
): NotificationPreferences | undefined {
  if (!data || data[key] === value) return data;
  return { ...data, [key]: value };
}

/**
 * One switch, optimistic: it flips at once and saves on its own. Rollback is compare-and-swap per switch: a
 * failed save puts the old value back only while the switch still shows this save's value, so a newer flip of
 * the same switch (or another switch) is never undone. Saves share one scope, so they reach the server in order.
 */
export function setPreferenceOptions(
  qc: QueryClient,
  userId: string
): UseMutationOptions<NotificationPreferences, ApiError, SetPreferenceVars, { previous: boolean | undefined }> {
  return {
    mutationKey: PREFERENCES_DATA_KEY,
    scope: { id: "preferences" },
    mutationFn: async ({ key, value }) => must(await updatePreferences({ [key]: value })).data,
    onMutate: async ({ key, value }) => {
      await qc.cancelQueries({ queryKey: qk.preferences(userId) });
      const previous = qc.getQueryData<NotificationPreferences>(qk.preferences(userId))?.[key];
      qc.setQueryData<NotificationPreferences>(qk.preferences(userId), (d) => writeSwitch(d, key, value));
      return { previous };
    },
    onError: (_e, { key, value }, ctx) => {
      if (ctx?.previous === undefined) return;
      qc.setQueryData<NotificationPreferences>(qk.preferences(userId), (d) =>
        d && d[key] === value ? writeSwitch(d, key, ctx.previous as boolean) : d
      );
    },
    onSettled: () => gatedInvalidate(qc, PREFERENCES_DATA_KEY, invalidationsFor("preferences", userId)),
  };
}

export function useSetPreference() {
  const qc = useQueryClient();
  const userId = useSessionUserId() ?? "";
  return useMutation(setPreferenceOptions(qc, userId));
}

/** Writes `monthReviewSeen` into the cached preferences (a no-op while they are not cached). */
export function writeMonthReviewSeen(
  data: NotificationPreferences | undefined,
  value: string | null
): NotificationPreferences | undefined {
  if (!data || data.monthReviewSeen === value) return data;
  return { ...data, monthReviewSeen: value };
}

/**
 * RD-5 (plan 57b §4): the month card's "See it" and Dismiss both save `monthReviewSeen` = the current month.
 * Optimistic (the card goes at once); a failure puts the old value back only while the cache still shows this
 * save's value (compare-and-swap), and the caller toasts. Shares the preferences scope, so saves stay in order.
 */
export function setMonthReviewSeenOptions(
  qc: QueryClient,
  userId: string
): UseMutationOptions<NotificationPreferences, ApiError, string, { previous: string | null | undefined }> {
  return {
    mutationKey: PREFERENCES_DATA_KEY,
    scope: { id: "preferences" },
    // The device zone rides along: the BE judges "not after the current month" in the body's zone, so a user
    // with no stored zone who is ahead of UTC is not refused just after local midnight on the 1st (RD-5a).
    mutationFn: async (month) => must(await updatePreferences({ monthReviewSeen: month, timeZone: browserTimeZone() })).data,
    onMutate: async (month) => {
      await qc.cancelQueries({ queryKey: qk.preferences(userId) });
      const previous = qc.getQueryData<NotificationPreferences>(qk.preferences(userId))?.monthReviewSeen;
      qc.setQueryData<NotificationPreferences>(qk.preferences(userId), (d) => writeMonthReviewSeen(d, month));
      return { previous };
    },
    onError: (_e, month, ctx) => {
      if (ctx?.previous === undefined) return;
      qc.setQueryData<NotificationPreferences>(qk.preferences(userId), (d) =>
        d && d.monthReviewSeen === month ? writeMonthReviewSeen(d, ctx.previous as string | null) : d
      );
    },
    onSettled: () => gatedInvalidate(qc, PREFERENCES_DATA_KEY, invalidationsFor("preferences", userId)),
  };
}

export function useSetMonthReviewSeen() {
  const qc = useQueryClient();
  const userId = useSessionUserId() ?? "";
  return useMutation(setMonthReviewSeenOptions(qc, userId));
}

/** Not optimistic; success refetches the preferences (the "Last changed in …" date). */
export function useChangePassword() {
  const qc = useQueryClient();
  const userId = useSessionUserId() ?? "";
  return useMutation(
    dataMutationOptions(qc, userId, PREFERENCES_DATA_KEY, "preferences", (v: ChangePasswordRequest) => changePassword(v))
  );
}

/** Nothing to refresh: success logs out. `gcTime: 0` keeps the password out of the cache. */
export function useDeleteAccount() {
  return useMutation<void, ApiError, DeleteAccountRequest>({
    mutationFn: async (v) => {
      must(await deleteAccount(v));
    },
    gcTime: 0,
  });
}

// ------------------------------------------------------------------ time zone (plan 55-R4b §3)

export const TIME_ZONE_SYNC_KEY = "gid_tz_synced";

/**
 * The zone to send, or null. Only when the stored zone differs from the device's, and only once per session:
 * `sentThisSession` is the zone already sent in this tab's session (sessionStorage).
 */
export function timeZoneToSync(device: string, stored: string | null, sentThisSession: string | null): string | null {
  if (!device || device === stored) return null;
  if (sentThisSession === device) return null;
  return device;
}

function readSent(): string | null {
  try {
    return sessionStorage.getItem(TIME_ZONE_SYNC_KEY);
  } catch {
    return null;
  }
}

function markSent(tz: string): void {
  try {
    sessionStorage.setItem(TIME_ZONE_SYNC_KEY, tz);
  } catch {
    // Private mode: it may send again next load, which is harmless.
  }
}

/**
 * Mounted once in `MainLayout` (signed-in pages only). Reads the preferences and PATCHes the device's zone when
 * it differs, once per session. Never while a transport is installed (`/demo`), which never mounts it anyway.
 */
export function useTimeZoneSync(): void {
  const qc = useQueryClient();
  const userId = useSessionUserId();
  const demo = getActiveApiTransport() !== null;
  const prefs = usePreferences({ enabled: !demo });
  const stored = prefs.data?.timeZone ?? null;
  const loaded = prefs.isSuccess;
  useEffect(() => {
    if (!loaded || !userId || getActiveApiTransport() !== null) return;
    const tz = timeZoneToSync(browserTimeZone(), stored, readSent());
    if (!tz) return;
    markSent(tz);
    void updatePreferences({ timeZone: tz }).then((r) => {
      if (r.ok) qc.setQueryData(qk.preferences(userId), r.data);
    });
  }, [loaded, stored, userId, qc]);
}
