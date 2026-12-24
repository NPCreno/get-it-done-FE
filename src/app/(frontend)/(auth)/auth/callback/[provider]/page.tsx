import type { Metadata } from "next";
import AuthLayout from "@/app/components/auth/AuthLayout";
import SocialCallbackView from "@/app/components/social/SocialCallbackView";

/**
 * FEAT-04b: where Google or Discord send the browser back, `/auth/callback/<provider>?code=…&state=…`. The client
 * removes the query from the address bar and posts it to the BFF `/api/auth/social/callback`. No referrer leaves
 * this page, and it is never indexed. An open route (`openRoutes`): no redirect, signed in or not.
 */
export const metadata: Metadata = {
  title: "Signing in | Get It Done",
  referrer: "no-referrer",
  robots: { index: false, follow: false },
};

export default async function SocialCallbackPage({ params }: { params: Promise<{ provider: string }> }) {
  const { provider } = await params;
  return (
    <AuthLayout>
      <SocialCallbackView provider={provider} />
    </AuthLayout>
  );
}
