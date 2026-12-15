"use client";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { QueryClient, UseMutationOptions } from "@tanstack/react-query";
import { deleteUpload, getLayout, listUploads, putLayout, registerUpload } from "@/app/api/bulletinRequests";
import { updatePreferences } from "@/app/api/userRequests";
import type { Layout, Upload, UploadKind } from "@/app/contracts/bulletin";
import type { NotificationPreferences } from "@/app/contracts/responses";
import type { DashboardMode } from "@/app/contracts/enums";
import { signedInUserId } from "@/lib/sessionUser";
import { SESSION_CHANGED_MESSAGE } from "@/lib/apiClient";
import { completePhone, repairWide } from "@/lib/bulletin/layout";
import { qk } from "./keys";
import { useSessionUserId } from "./queries";
import { ApiError, must, unwrap } from "./unwrap";

/** FEAT-16 bulletin: the query layer (my layout, my images, the Legacy/Bulletin choice). */

export const layoutSpec = (id: string) => ({
  queryKey: qk.bulletinLayout(id),
  queryFn: async ({ signal }: { signal: AbortSignal }) => {
    const l = unwrap(await getLayout(id, signal));
    // FEAT-16g: a layout saved under the older sizes is fitted to today's (the server does the same).
    const wide = repairWide(l.wide);
    return { ...l, wide, phone: completePhone(wide, l.phone) };
  },
});

export function useLayout(opts: { enabled?: boolean } = {}) {
  const id = useSessionUserId();
  return useQuery({ ...layoutSpec(id ?? ""), enabled: !!id && (opts.enabled ?? true), staleTime: 5 * 60_000 });
}

export function useUploads(opts: { enabled?: boolean } = {}) {
  const id = useSessionUserId();
  return useQuery({
    queryKey: qk.uploads(id ?? ""),
    queryFn: async ({ signal }) => unwrap(await listUploads(id, signal)),
    enabled: !!id && (opts.enabled ?? true),
    staleTime: 5 * 60_000,
  });
}

function sameUser(userId: string): void {
  const now = signedInUserId();
  if (now && now !== userId) {
    throw new ApiError({ ok: false, status: 403, kind: "forbidden", message: SESSION_CHANGED_MESSAGE });
  }
}

/** A save answered 409: the layout changed on another device or tab. */
export const isStale = (e: unknown): boolean => e instanceof ApiError && e.failure.status === 409;

/**
 * Saves the whole layout, optimistic. Saves share one scope, so they go out in order, and each one sends the
 * version the cache holds when it leaves (the server's answer to the save before it), so my own saves in a row
 * never clash. A 409 or any failure refetches the server's layout; the caller toasts.
 */
export function saveLayoutOptions(
  qc: QueryClient,
  userId: string
): UseMutationOptions<Layout, ApiError, Layout, { previous: Layout | undefined }> {
  const key = qk.bulletinLayout(userId);
  return {
    mutationKey: ["bulletinLayout"],
    scope: { id: "bulletinLayout" },
    mutationFn: async (layout) => {
      sameUser(userId);
      const version = qc.getQueryData<Layout>(key)?.version ?? layout.version;
      return must(await putLayout({ ...layout, version }, userId)).data;
    },
    onMutate: async (layout) => {
      await qc.cancelQueries({ queryKey: key });
      const previous = qc.getQueryData<Layout>(key);
      // Keep the confirmed version: only the server's answer moves it.
      qc.setQueryData<Layout>(key, { ...layout, version: previous?.version ?? layout.version });
      return { previous };
    },
    onSuccess: (saved) => {
      qc.setQueryData<Layout>(key, saved);
    },
    onError: () => {
      void qc.invalidateQueries({ queryKey: key });
    },
  };
}

export function useSaveLayout() {
  const qc = useQueryClient();
  const userId = useSessionUserId() ?? "";
  return useMutation(saveLayoutOptions(qc, userId));
}

/** Adds an image already in storage to my uploads (the website checks it). */
export function useRegisterUpload() {
  const qc = useQueryClient();
  const userId = useSessionUserId() ?? "";
  return useMutation<Upload, ApiError, { kind: UploadKind; url: string }>({
    mutationFn: async (v) => {
      sameUser(userId);
      return must(await registerUpload(v, userId)).data;
    },
    onSuccess: (u) => {
      qc.setQueryData<Upload[]>(qk.uploads(userId), (list) => (list ? [u, ...list.filter((x) => x.id !== u.id)] : list));
      void qc.invalidateQueries({ queryKey: qk.uploads(userId) });
    },
  });
}

/** Deletes an image; the server takes it off my layout too, so the layout refetches. */
export function useDeleteUpload() {
  const qc = useQueryClient();
  const userId = useSessionUserId() ?? "";
  return useMutation<{ url: string }, ApiError, string>({
    // After any layout save in flight, so the refetched layout is the newest.
    scope: { id: "bulletinLayout" },
    mutationFn: async (uploadId) => {
      sameUser(userId);
      return must(await deleteUpload(uploadId, userId)).data;
    },
    onSuccess: (_d, uploadId) => {
      qc.setQueryData<Upload[]>(qk.uploads(userId), (list) => list?.filter((x) => x.id !== uploadId));
      // Waited for: the server bumped the layout's version, and the next save must send the new one.
      return Promise.all([
        qc.invalidateQueries({ queryKey: qk.uploads(userId) }),
        qc.invalidateQueries({ queryKey: qk.bulletinLayout(userId) }),
      ]);
    },
  });
}

/** Legacy or Bulletin (profile preference). Optimistic; switching never touches the saved layout. */
export function useSetDashboardMode() {
  const qc = useQueryClient();
  const userId = useSessionUserId() ?? "";
  const key = qk.preferences(userId);
  return useMutation<NotificationPreferences, ApiError, DashboardMode, { previous: DashboardMode | null | undefined }>({
    mutationKey: ["preferencesData"],
    scope: { id: "preferences" },
    mutationFn: async (mode) => must(await updatePreferences({ dashboardMode: mode })).data,
    onMutate: async (mode) => {
      await qc.cancelQueries({ queryKey: key });
      const previous = qc.getQueryData<NotificationPreferences>(key)?.dashboardMode;
      qc.setQueryData<NotificationPreferences>(key, (d) => (d ? { ...d, dashboardMode: mode } : d));
      return { previous };
    },
    onError: (_e, mode, ctx) => {
      if (ctx?.previous === undefined) return;
      qc.setQueryData<NotificationPreferences>(key, (d) =>
        d && d.dashboardMode === mode ? { ...d, dashboardMode: ctx.previous ?? null } : d
      );
    },
    onSuccess: (data) => {
      qc.setQueryData(key, data);
    },
  });
}
