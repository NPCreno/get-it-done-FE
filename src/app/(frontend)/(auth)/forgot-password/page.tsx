import { redirect } from "next/navigation";
import AuthLayout from "@/app/components/auth/AuthLayout";
import RecoveryResetView from "@/app/components/auth/RecoveryResetView";
import { PASSWORD_RESET_ENABLED } from "@/lib/passwordReset";

/**
 * FEAT-12 (plan 68b §2): reset a forgotten password with a recovery code, in board 06's auth layout. R2's
 * email form (`ForgotPasswordView`) stays in the code, unused, for FEAT-02's email reset.
 */
export default function ForgotPasswordPage() {
  if (!PASSWORD_RESET_ENABLED) redirect("/login");
  return (
    <AuthLayout>
      <RecoveryResetView />
    </AuthLayout>
  );
}
