import type { ReactNode } from "react";
import { cookies } from "next/headers";
import { HydrationBoundary } from "@tanstack/react-query";
import { prefetchSignedIn } from "@/lib/query/serverPrefetch";
import SignedInShell from "./SignedInShell";

/**
 * ARCH-04: the signed-in pages' segment layout. PERF-01: on a full page load the server reads the profile and the
 * preferences (`prefetchSignedIn`) and hands them to the browser's query cache, so the shell and Today don't wait on
 * two browser round trips to the backend. Client navigations keep this layout and fetch nothing here.
 */
export default async function SignedInLayout({ children }: { children: ReactNode }) {
  const token = (await cookies()).get("access_token")?.value;
  const state = await prefetchSignedIn(token, {
    apiUrl: process.env.NEXT_PUBLIC_API_URL,
    jwtSecret: process.env.JWT_SECRET,
  });
  const shell = <SignedInShell>{children}</SignedInShell>;
  return state ? <HydrationBoundary state={state}>{shell}</HydrationBoundary> : shell;
}
