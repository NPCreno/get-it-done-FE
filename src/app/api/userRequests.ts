import { apiClient, apiPath } from "@/lib/apiClient";
import { NotificationPreferencesSchema, UserSchema } from "../contracts/responses";
import {
  ChangePasswordRequestSchema,
  CreateUserRequestSchema,
  DeleteAccountRequestSchema,
  UpdatePreferencesRequestSchema,
  UpdateUserRequestSchema,
} from "../contracts/requests";
import type { CreateUserDraft } from "../contracts/mappers";
import type {
  ChangePasswordRequest,
  DeleteAccountRequest,
  UpdatePreferencesRequest,
  UpdateUserRequest,
} from "../contracts/requests";
import { changePasswordPath, deleteAccountPath, preferencesPath } from "./paths";

export const createUser = (payload: CreateUserDraft) =>
  apiClient("/api/auth/signup", {
    method: "POST",
    body: payload,
    requestSchema: CreateUserRequestSchema,
    auth: false,
    sameOrigin: true,
    // UX-03: the signup route waits up to 55 s for a sleeping backend.
    timeoutMs: 60_000,
    fallbackError: "Failed to create account",
  });

// The backend returns the raw user here, not an envelope.
export const getUser = (userId: string, opts?: { signal?: AbortSignal }) =>
  apiClient(apiPath`/user/get/${userId}`, {
    expect: "raw",
    schema: UserSchema,
    signal: opts?.signal,
    fallbackError: "Failed to load user",
  });

export const updateUser = (userid: string, payload: UpdateUserRequest) =>
  apiClient(apiPath`/user/update/${userid}`, {
    method: "PATCH",
    body: payload,
    requestSchema: UpdateUserRequestSchema,
    expect: "raw",
    fallbackError: "Failed to update profile",
  });

// R4 (RB-2) Settings: the notification switches and the zone, the password, the account.
export const getPreferences = (opts?: { signal?: AbortSignal }) =>
  apiClient(preferencesPath(), {
    schema: NotificationPreferencesSchema,
    signal: opts?.signal,
    fallbackError: "Failed to load your settings",
  });

export const updatePreferences = (payload: UpdatePreferencesRequest) =>
  apiClient(preferencesPath(), {
    method: "PATCH",
    body: payload,
    requestSchema: UpdatePreferencesRequestSchema,
    schema: NotificationPreferencesSchema,
    fallbackError: "Couldn't save that setting",
  });

export const changePassword = (payload: ChangePasswordRequest) =>
  apiClient(changePasswordPath(), {
    method: "POST",
    body: payload,
    requestSchema: ChangePasswordRequestSchema,
    expect: "none",
    fallbackError: "Couldn't change your password",
  });

export const deleteAccount = (payload: DeleteAccountRequest) =>
  apiClient(deleteAccountPath(), {
    method: "POST",
    body: payload,
    requestSchema: DeleteAccountRequestSchema,
    expect: "none",
    fallbackError: "Couldn't delete your account",
  });
