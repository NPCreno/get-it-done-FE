import { apiClient } from "@/lib/apiClient";
import { CreateFocusSessionRequestSchema, type CreateFocusSessionRequest } from "../contracts/requests";
import { FocusSessionSchema } from "../contracts/responses";
import { focusSessionsPath } from "./paths";

/**
 * R3 (RB-1): record one finished focus round. Idempotent on `clientId` (a repeat returns the stored row), so
 * the offline queue may retry it.
 */
export const postFocusSession = (body: CreateFocusSessionRequest) =>
  apiClient(focusSessionsPath(), {
    method: "POST",
    body,
    requestSchema: CreateFocusSessionRequestSchema,
    schema: FocusSessionSchema,
    fallbackError: "Failed to save the focus session",
  });
