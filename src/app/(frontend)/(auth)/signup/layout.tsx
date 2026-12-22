import type { Metadata } from "next";
import type { ReactNode } from "react";

/** QA-01: the page itself is a client component, so its tab title is set here. */
export const metadata: Metadata = { title: "Sign up | Get It Done" };

export default function Layout({ children }: { children: ReactNode }) {
  return children;
}
