"use client";
import AuthLayout from "@/app/components/auth/AuthLayout";
import LoginForm from "@/app/components/auth/LoginForm";
import SignupForm from "@/app/components/auth/SignupForm";
import ForgotPasswordView from "@/app/components/auth/ForgotPasswordView";
import ForgotPasswordTabs from "@/app/components/auth/ForgotPasswordTabs";
import ResetPasswordView from "@/app/components/auth/ResetPasswordView";
import { LOGIN_COPY, SIGNUP_COPY } from "@/app/components/auth/authCopy";
import { resetNoticeText } from "@/lib/recoveryCodes";
import type { ResetMethod } from "@/lib/emailReset";

export type AuthPreviewPage = "login" | "signup" | "forgot" | "forgot-email" | "reset";
export type ResetPreviewState = "form" | "notoken" | "error";

const SAMPLE_TOKEN = "sample-preview-token";
const LINK_ERROR = "This reset link is invalid or has expired. Ask for a new one.";

/** Board 06's example values (rence@gmail.com, lemontree4 …) so the build can sit next to each frame. */
export default function AuthPreview({
  page,
  reset,
  empty,
  left,
  method = "email",
  sent = false,
  resetState = "form",
  noEmail = false,
  unavailable = false,
}: {
  page: AuthPreviewPage;
  reset: boolean;
  empty: boolean;
  left: string | null;
  method?: ResetMethod;
  sent?: boolean;
  resetState?: ResetPreviewState;
  noEmail?: boolean;
  unavailable?: boolean;
}) {
  if (page === "signup") {
    return (
      <AuthLayout alt={{ lead: SIGNUP_COPY.altLead, label: SIGNUP_COPY.altLink, href: "/dev/auth?page=login" }}>
        <SignupForm
          onSignedUp={() => undefined}
          preview={empty ? undefined : { values: { fullname: "Rence", username: "rence", email: "rence@gmail", password: "lemontree42" }, touched: { email: true } }}
        />
      </AuthLayout>
    );
  }
  if (page === "forgot") {
    // FEAT-02: the tabs (FEAT-12's recovery-code form is the second one). Sample values only; never sends.
    return (
      <AuthLayout>
        <ForgotPasswordTabs
          key={`${method}-${String(unavailable)}`}
          emailEnabled={!noEmail}
          method={unavailable ? "code" : method}
          preview={{
            email: empty ? undefined : { email: "rence@gmail.com", sentTo: sent ? "rence@gmail.com" : null },
            code:
              empty || unavailable
                ? undefined
                : {
                    values: { identifier: "rence", code: "7k3m q9td 2wxa h5r", newPassword: "lemontree42", confirmPassword: "lemontree4" },
                    touched: { code: true, newPassword: true, confirmPassword: true },
                  },
            unavailable,
          }}
        />
      </AuthLayout>
    );
  }
  if (page === "reset") {
    // FEAT-02 `/reset-password`: the form, the no-token state, or a used link (400).
    return (
      <AuthLayout>
        <ResetPasswordView
          preview={
            resetState === "notoken"
              ? { token: null }
              : {
                  token: SAMPLE_TOKEN,
                  values: empty ? undefined : { newPassword: "lemontree42", confirmPassword: resetState === "error" ? "lemontree42" : "lemontree4" },
                  touched: empty || resetState === "error" ? undefined : { newPassword: true, confirmPassword: true },
                  error: resetState === "error" ? { message: LINK_ERROR, newLink: true } : undefined,
                }
          }
        />
      </AuthLayout>
    );
  }
  if (page === "forgot-email") {
    return (
      <AuthLayout>
        <ForgotPasswordView onSend={async () => ({ kind: "sent" })} preview={empty ? undefined : { email: "rence@gmail.com", sentTo: "rence@gmail.com" }} />
      </AuthLayout>
    );
  }
  return (
    <AuthLayout alt={{ lead: LOGIN_COPY.altLead, label: LOGIN_COPY.altLink, href: "/dev/auth?page=signup" }}>
      {left !== null ? (
        <LoginForm resetEnabled={reset} preview={{ notice: resetNoticeText("1", left) ?? undefined }} />
      ) : (
        <LoginForm
          resetEnabled={reset}
          preview={empty ? undefined : { values: { usernameOrEmail: "rence@gmail.com", password: "lemontree4", rememberMe: false }, alert: { kind: "credentials" } }}
        />
      )}
    </AuthLayout>
  );
}
