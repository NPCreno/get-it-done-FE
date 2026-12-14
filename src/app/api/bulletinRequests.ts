import { apiClient } from "@/lib/apiClient";
import {
  DeletedUploadSchema,
  LayoutSchema,
  UploadListSchema,
  UploadSchema,
  type Layout,
  type UploadKind,
} from "../contracts/bulletin";
import { dashboardLayoutPath, uploadsPath } from "./paths";

/** FEAT-16: my bulletin layout (the default one, version 0, until I save). */
export const getLayout = (asUser?: string, signal?: AbortSignal) =>
  apiClient(dashboardLayoutPath(), { schema: LayoutSchema, asUser, signal, fallbackError: "Couldn't load your layout" });

/** Saves the whole layout. `version` is the one I loaded; a stale one answers 409. */
export const putLayout = (layout: Layout, asUser?: string) =>
  apiClient(dashboardLayoutPath(), {
    method: "PUT",
    body: layout,
    requestSchema: LayoutSchema,
    schema: LayoutSchema,
    asUser,
    fallbackError: "Couldn't save your layout",
  });

/** My uploaded stickers and backgrounds, newest first. */
export const listUploads = (asUser?: string, signal?: AbortSignal) =>
  apiClient(uploadsPath(), { schema: UploadListSchema, asUser, signal, fallbackError: "Couldn't load your images" });

/**
 * Records an image already stored in Vercel Blob, through the website (it checks the file and adds the
 * internal secret the backend wants). A refused image is deleted from storage there.
 */
export const registerUpload = (body: { kind: UploadKind; url: string }, asUser?: string) =>
  apiClient("/api/uploads", {
    method: "POST",
    body,
    sameOrigin: true,
    schema: UploadSchema,
    asUser,
    timeoutMs: 60_000,
    fallbackError: "Couldn't add the image",
  });

/** Deletes an image (and takes it off the layout), through the website, which also removes the file. */
export const deleteUpload = (uploadId: string, asUser?: string) =>
  apiClient(`/api/uploads/${encodeURIComponent(uploadId)}`, {
    method: "DELETE",
    sameOrigin: true,
    schema: DeletedUploadSchema,
    asUser,
    timeoutMs: 60_000,
    fallbackError: "Couldn't delete the image",
  });
