"use client";
import AuthLayout from "@/app/components/auth/AuthLayout";
import LoginForm from "@/app/components/auth/LoginForm";
import SignupForm from "@/app/components/auth/SignupForm";
import ForgotPasswordView from "@/app/components/auth/ForgotPasswordView";
import { LOGIN_COPY, SIGNUP_COPY } from "@/app/components/auth/authCopy";

/** Board 06's example values (rence@gmail.com, lemontree4 …) so the build can sit next to each frame. */
export default function AuthPreview({ page, reset, empty }: { page: "login" | "signup" | "forgot"; reset: boolean; empty: boolean }) {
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
    return (
      <AuthLayout>
        <ForgotPasswordView onSend={async () => undefined} preview={empty ? undefined : { email: "rence@gmail.com", sentTo: "rence@gmail.com" }} />
      </AuthLayout>
    );
  }
  return (
    <AuthLayout alt={{ lead: LOGIN_COPY.altLead, label: LOGIN_COPY.altLink, href: "/dev/auth?page=signup" }}>
      <LoginForm
        resetEnabled={reset}
        preview={empty ? undefined : { values: { usernameOrEmail: "rence@gmail.com", password: "lemontree4", rememberMe: false }, alert: { kind: "credentials" } }}
      />
    </AuthLayout>
  );
}
