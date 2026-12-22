import LoadingPage from "@/app/components/loader";

/**
 * ARCH-04: while a signed-in page's code loads on navigation, the theme's page loader (UX-04) covers the shell's
 * scroll box, the same overlay the pages show on their first load, so the hand-off reads as one loader.
 */
export default function SignedInLoading() {
  return <LoadingPage />;
}
