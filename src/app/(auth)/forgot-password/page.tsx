import { redirect } from "next/navigation";
import AuthLayout from "@/app/components/auth/AuthLayout";
import ForgotPasswordView from "@/app/components/auth/ForgotPasswordView";
import { PASSWORD_RESET_ENABLED } from "@/lib/passwordReset";

/**
 * R2: board 06 "Forgot password". Unreachable until FEAT-02 sends reset emails: with the flag off this
 * route goes to `/login` and nothing links here. `/dev/auth?page=forgot` shows the page in development.
 */
export default function ForgotPasswordPage() {
  if (!PASSWORD_RESET_ENABLED) redirect("/login");
  return (
    <AuthLayout>
      <ForgotPasswordView />
    </AuthLayout>
  );
}
