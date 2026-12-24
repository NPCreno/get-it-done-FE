import type { Metadata } from "next";
import AuthLayout from "@/app/components/auth/AuthLayout";
import VerifyEmailView from "@/app/components/verify/VerifyEmailView";

/**
 * FEAT-13: the confirmation email's page, `/verify-email#token=…`. The token is in the fragment, which no server
 * sees; the client reads it once, removes it from the address bar and confirms. No referrer leaves this page, and
 * it is never indexed. An open route (`openRoutes`): no redirect, signed in or not.
 */
export const metadata: Metadata = {
  title: "Confirm your email | Get It Done",
  referrer: "no-referrer",
  robots: { index: false, follow: false },
};

export default function VerifyEmailPage() {
  return (
    <AuthLayout>
      <VerifyEmailView />
    </AuthLayout>
  );
}
