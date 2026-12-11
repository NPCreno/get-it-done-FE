"use client";
import AuthLayout from "@/app/components/auth/AuthLayout";
import LoginForm from "@/app/components/auth/LoginForm";
import SignupForm from "@/app/components/auth/SignupForm";
import ForgotPasswordView from "@/app/components/auth/ForgotPasswordView";
import RecoveryResetView from "@/app/components/auth/RecoveryResetView";
import { LOGIN_COPY, SIGNUP_COPY } from "@/app/components/auth/authCopy";
import { resetNoticeText } from "@/lib/recoveryCodes";

export type AuthPreviewPage = "login" | "signup" | "forgot" | "forgot-email";

/** Board 06's example values (rence@gmail.com, lemontree4 …) so the build can sit next to each frame. */
export default function AuthPreview({
  page,
  reset,
  empty,
  left,
}: {
  page: AuthPreviewPage;
  reset: boolean;
  empty: boolean;
  left: string | null;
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
    // FEAT-12: sample values only; the preview never sends.
    return (
      <AuthLayout>
        <RecoveryResetView
          preview={
            empty
              ? undefined
              : {
                  values: { identifier: "rence", code: "7k3m q9td 2wxa h5r", newPassword: "lemontree42", confirmPassword: "lemontree4" },
                  touched: { code: true, newPassword: true, confirmPassword: true },
                }
          }
        />
      </AuthLayout>
    );
  }
  if (page === "forgot-email") {
    return (
      <AuthLayout>
        <ForgotPasswordView onSend={async () => undefined} preview={empty ? undefined : { email: "rence@gmail.com", sentTo: "rence@gmail.com" }} />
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
