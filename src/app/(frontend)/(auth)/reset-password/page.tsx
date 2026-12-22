import type { Metadata } from "next";
import AuthLayout from "@/app/components/auth/AuthLayout";
import ResetPasswordView from "@/app/components/auth/ResetPasswordView";

/**
 * FEAT-02 (plan 69b §3): the email link's page, `/reset-password#token=…`. The token is in the fragment, which
 * no server sees; the client reads it once and removes it from the address bar. No referrer leaves this page,
 * and it is never indexed. An open route (`openRoutes`): no redirect, signed in or not.
 */
export const metadata: Metadata = {
  title: "Set a new password | Get It Done",
  referrer: "no-referrer",
  robots: { index: false, follow: false },
};

export default function ResetPasswordPage() {
  return (
    <AuthLayout>
      <ResetPasswordView />
    </AuthLayout>
  );
}
