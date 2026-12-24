import { apiClient, apiPath } from "@/lib/apiClient";
import {
  CreatedRecoveryCodesSchema,
  NotificationPreferencesSchema,
  PasswordResetConfirmedSchema,
  EmailVerificationStatusSchema,
  EmailVerifiedSchema,
  RecoverResultSchema,
  RecoveryCodesStatusSchema,
  UserSchema,
} from "../contracts/responses";
import {
  ChangePasswordRequestSchema,
  CreateRecoveryCodesRequestSchema,
  CreateUserRequestSchema,
  DeleteAccountRequestSchema,
  PasswordResetConfirmSchema,
  PasswordResetRequestSchema,
  VerifyEmailRequestSchema,
  RecoverRequestSchema,
  UpdatePreferencesRequestSchema,
  UpdateUserRequestSchema,
} from "../contracts/requests";
import type { CreateUserDraft } from "../contracts/mappers";
import type {
  ChangePasswordRequest,
  CreateRecoveryCodesRequest,
  DeleteAccountRequest,
  PasswordResetConfirm,
  PasswordResetRequest,
  VerifyEmailRequest,
  RecoverRequest,
  UpdatePreferencesRequest,
  UpdateUserRequest,
} from "../contracts/requests";
import {
  changePasswordPath,
  deleteAccountPath,
  emailVerificationPath,
  emailVerificationResendPath,
  preferencesPath,
  recoveryCodesPath,
} from "./paths";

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

// FEAT-12 recovery codes. The created codes are the caller's alone: never cached, stored or logged.
export const getRecoveryCodes = (opts?: { signal?: AbortSignal }) =>
  apiClient(recoveryCodesPath(), {
    schema: RecoveryCodesStatusSchema,
    signal: opts?.signal,
    fallbackError: "Couldn't load your recovery codes",
  });

export const createRecoveryCodes = (payload: CreateRecoveryCodesRequest) =>
  apiClient(recoveryCodesPath(), {
    method: "POST",
    body: payload,
    requestSchema: CreateRecoveryCodesRequestSchema,
    schema: CreatedRecoveryCodesSchema,
    fallbackError: "Couldn't create recovery codes",
  });

/** Signed out, through the BFF (attested client IP). The BE's 400 and 429 sentences come back as the message. */
export const recoverPassword = (payload: RecoverRequest) =>
  apiClient("/api/auth/recover", {
    method: "POST",
    body: payload,
    requestSchema: RecoverRequestSchema,
    schema: RecoverResultSchema,
    auth: false,
    sameOrigin: true,
    // UX-03: the route waits up to 55 s for a sleeping backend.
    timeoutMs: 60_000,
    fallbackError: "Couldn't reset your password. Try again in a minute.",
  });

/**
 * FEAT-02: ask for a reset link, signed out, through the BFF (attested client IP). Success is the BE's 202 for
 * any email; a 503 means email reset is off; a 429 brings the BE's wait message.
 */
export const requestPasswordResetEmail = (payload: PasswordResetRequest) =>
  apiClient("/api/auth/password-reset/request", {
    method: "POST",
    body: payload,
    requestSchema: PasswordResetRequestSchema,
    expect: "none",
    auth: false,
    sameOrigin: true,
    // UX-03: the route waits up to 55 s for a sleeping backend.
    timeoutMs: 60_000,
    fallbackError: "Couldn't send the link. Try again in a minute.",
  });

/** FEAT-02: set a new password with the email link's token, through the BFF. The token is never logged or stored. */
export const confirmPasswordReset = (payload: PasswordResetConfirm) =>
  apiClient("/api/auth/password-reset/confirm", {
    method: "POST",
    body: payload,
    requestSchema: PasswordResetConfirmSchema,
    schema: PasswordResetConfirmedSchema,
    auth: false,
    sameOrigin: true,
    timeoutMs: 60_000,
    fallbackError: "Couldn't save your password. Try again in a minute.",
  });

// FEAT-13 email verification. Status and resend are the signed-in user's own (Bearer token).
export const getEmailVerification = (opts?: { signal?: AbortSignal }) =>
  apiClient(emailVerificationPath(), {
    schema: EmailVerificationStatusSchema,
    signal: opts?.signal,
    fallbackError: "Couldn't check your email confirmation",
  });

/** 202 with the BE's sentence (sent, or already confirmed); a 429 brings the BE's wait message, a 503 "isn't available". */
export const resendEmailVerification = () =>
  apiClient(emailVerificationResendPath(), {
    method: "POST",
    schema: EmailVerifiedSchema,
    fallbackError: "Couldn't send the link. Try again in a minute.",
  });

/** FEAT-13: confirm the email with the link's token, through the BFF (signed in or not). The token is never logged. */
export const confirmEmailVerification = (payload: VerifyEmailRequest) =>
  apiClient("/api/auth/verify-email", {
    method: "POST",
    body: payload,
    requestSchema: VerifyEmailRequestSchema,
    schema: EmailVerifiedSchema,
    auth: false,
    sameOrigin: true,
    // UX-03: the route waits up to 55 s for a sleeping backend.
    timeoutMs: 60_000,
    fallbackError: "Couldn't confirm your email. Try again in a minute.",
  });
