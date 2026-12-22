import type { Metadata } from "next";
import { Suspense } from "react";
import { redirect } from "next/navigation";
import AuthLayout from "@/app/components/auth/AuthLayout";
import ForgotPasswordTabs from "@/app/components/auth/ForgotPasswordTabs";
import { readEmailResetEnabled } from "@/app/api/auth/password-reset/status";
import { resetMethodOf } from "@/lib/emailReset";
import { PASSWORD_RESET_ENABLED } from "@/lib/passwordReset";

export const metadata: Metadata = { title: "Reset your password | Get It Done" };

/**
 * FEAT-12 (plan 68b §2) and FEAT-02 (plan 69b §2): reset a forgotten password in board 06's auth layout. When
 * the BE can send email (`emailEnabled`, read on the server and kept 60 s), two tabs: "Email me a link" (the
 * default) and "Use a recovery code", kept in `?method=email|code`. With email off, or the BE unreachable, only
 * the recovery-code form, exactly as before FEAT-02.
 */
export default async function ForgotPasswordPage({
  searchParams,
}: {
  searchParams: Promise<{ method?: string | string[] }>;
}) {
  if (!PASSWORD_RESET_ENABLED) redirect("/login");
  const [{ method }, emailEnabled] = await Promise.all([searchParams, readEmailResetEnabled()]);
  return (
    <AuthLayout>
      {/* The tab follows `?method=` through useSearchParams. */}
      <Suspense fallback={null}>
        <ForgotPasswordTabs emailEnabled={emailEnabled} method={resetMethodOf(method, emailEnabled)} />
      </Suspense>
    </AuthLayout>
  );
}
